const User = require('../models/User');
const DoseLog = require('../models/DoseLog');
const { sendSMS } = require('../services/twilioService');

// ADD/INVITE FAMILY MEMBER BY EMAIL
exports.addFamilyMember = async (req, res) => {
  try {
    const { email, relation, permission } = req.body;
    const userId = req.user.id;

    if (!email || !relation) {
      return res.status(400).json({ message: 'Email and relationship are required' });
    }

    const currentUsr = await User.findById(userId);
    if (currentUsr.email === email.toLowerCase()) {
      return res.status(400).json({ message: 'You cannot add yourself as a family member' });
    }

    // Look up target family member by email
    const memberUser = await User.findOne({ email: email.toLowerCase() });
    if (!memberUser) {
      return res.status(404).json({ message: 'No registered user found with this email. They must register first.' });
    }

    // Check if already added (any status)
    const alreadyAdded = currentUsr.familyMembers.some(
      (m) => m.userId.toString() === memberUser._id.toString()
    );
    if (alreadyAdded) {
      return res.status(400).json({ message: 'This member is already in your family list' });
    }

    // Add to current user's list with status pending, initiatedBy = currentUser
    currentUsr.familyMembers.push({
      userId: memberUser._id,
      relation,
      permission: permission || 'view',
      status: 'pending',
      initiatedBy: currentUsr._id
    });
    await currentUsr.save();

    // Add to target user's list with status pending, initiatedBy = currentUser (they need to approve)
    const reciprocalRelation = currentUsr.role === 'patient' ? 'Patient' : 'Caregiver';
    memberUser.familyMembers.push({
      userId: currentUsr._id,
      relation: reciprocalRelation,
      permission: 'view',
      status: 'pending',
      initiatedBy: currentUsr._id
    });
    await memberUser.save();

    // Send SMS invite to the family member if they have a phone number
    if (memberUser.phone) {
      try {
        const inviteMessage = `MedMinder: Hello ${memberUser.name}, ${currentUsr.name} has invited you as a family member (${relation}). Please log in to approve or decline this request.`;
        await sendSMS(memberUser.phone, inviteMessage);
        console.log(`[FamilyController] Invite SMS sent to ${memberUser.phone}`);
      } catch (smsErr) {
        console.error(`[FamilyController] Failed to send invite SMS:`, smsErr.message);
      }
    }

    res.status(200).json({
      message: 'Family member invite sent. Waiting for their approval.',
      familyMembers: currentUsr.familyMembers
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error sending family invite' });
  }
};

// APPROVE FAMILY MEMBER LINK
exports.approveFamilyMember = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const initiatorId = req.params.id; // the user who sent the invite

    const currentUser = await User.findById(currentUserId);
    if (!currentUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Find the pending entry in current user's family list initiated by initiatorId
    const entryInCurrent = currentUser.familyMembers.find(
      (m) =>
        m.userId.toString() === initiatorId &&
        m.status === 'pending' &&
        m.initiatedBy.toString() === initiatorId
    );
    if (!entryInCurrent) {
      return res.status(404).json({ message: 'No pending invite found from this user' });
    }

    // Approve in current user's doc
    entryInCurrent.status = 'approved';
    await currentUser.save();

    // Approve reciprocal entry in initiator's doc
    const initiatorUser = await User.findById(initiatorId);
    if (initiatorUser) {
      const entryInInitiator = initiatorUser.familyMembers.find(
        (m) => m.userId.toString() === currentUserId && m.status === 'pending'
      );
      if (entryInInitiator) {
        entryInInitiator.status = 'approved';
        await initiatorUser.save();
      }
    }

    res.status(200).json({
      message: 'Family member approved successfully',
      familyMembers: currentUser.familyMembers
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error approving family member' });
  }
};

// GET LINKED FAMILY MEMBERS
exports.getFamilyMembers = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('familyMembers.userId', 'name email phone role avatarUrl').populate('familyMembers.initiatedBy', 'name');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json(user.familyMembers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error retrieving family list' });
  }
};

// DELETE FAMILY MEMBER LINK
exports.removeFamilyMember = async (req, res) => {
  try {
    const userId = req.user.id;
    const memberId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Remove from user's list
    user.familyMembers = user.familyMembers.filter(
      (m) => m.userId.toString() !== memberId
    );
    await user.save();

    // Remove from target user's list (reciprocal clean-up)
    const targetUser = await User.findById(memberId);
    if (targetUser) {
      targetUser.familyMembers = targetUser.familyMembers.filter(
        (m) => m.userId.toString() !== userId
      );
      await targetUser.save();
    }

    res.status(200).json({
      message: 'Family member link removed successfully',
      familyMembers: user.familyMembers
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error removing family member' });
  }
};

// CAREGIVER VIEW: GET ALL LINKED PATIENTS AND TIMELINES (only approved)
exports.getCaregiverDashboard = async (req, res) => {
  try {
    const caregiverId = req.user.id;
    const caregiver = await User.findById(caregiverId);

    if (caregiver.role !== 'caregiver') {
      return res.status(403).json({ message: 'Access denied. Caregiver role required.' });
    }

    // Get patients who approved this caregiver
    const patients = await User.find({
      'familyMembers.userId': caregiverId,
      'familyMembers.status': 'approved'
    }).select('name email phone avatarUrl');

    const patientData = [];
    
    // Get adherence logs for each patient for today
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    for (const patient of patients) {
      const doses = await DoseLog.find({
        userId: patient._id,
        scheduledTime: { $gte: startOfDay, $lte: endOfDay }
      }).populate('medicineId');

      const total = doses.length;
      const taken = doses.filter(d => d.status === 'taken').length;
      const adherence = total > 0 ? Math.round((taken / total) * 100) : 100;

      patientData.push({
        patient,
        todayAdherence: adherence,
        todayDoses: doses
      });
    }

    res.status(200).json(patientData);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error loading caregiver data' });
  }
};
