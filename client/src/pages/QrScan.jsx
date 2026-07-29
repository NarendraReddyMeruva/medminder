import React, { useEffect, useState, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { apiRequest } from '../utils/api';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, CameraOff, AlertCircle, ArrowLeft } from 'lucide-react';

const QrScan = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAutofillRedirect = searchParams.get('autofill') === 'true';

  const [scanError, setScanError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const qrRef = useRef(null);
  const html5QrCodeRef = useRef(null);

  const startScanner = async () => {
    try {
      setScanError('');
      const devices = await Html5Qrcode.getCameras();
      if (!devices || devices.length === 0) {
        setScanError('No cameras detected. Please make sure camera permissions are enabled.');
        return;
      }

      // Pick back camera if available, otherwise default to first
      const backCamera = devices.find(device => 
        device.label.toLowerCase().includes('back') || 
        device.label.toLowerCase().includes('rear')
      );
      const cameraId = backCamera ? backCamera.id : devices[0].id;

      const html5QrCode = new Html5Qrcode('qr-reader-container');
      html5QrCodeRef.current = html5QrCode;

      await html5QrCode.start(
        cameraId,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 }
        },
        async (decodedText) => {
          // Success Callback
          await stopScanner();
          handleScannedData(decodedText);
        },
        (errorMessage) => {
          // Silent log or verbose warnings
        }
      );

      setCameraActive(true);
    } catch (err) {
      console.error('Camera startup error:', err);
      setScanError('Could not access camera feed. Verify browser permissions.');
    }
  };

  const stopScanner = async () => {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
      } catch (err) {
        console.error('Error stopping scanner:', err);
      }
    }
    setCameraActive(false);
  };

  useEffect(() => {
    startScanner();
    return () => {
      stopScanner();
    };
  }, []);

  const handleScannedData = async (text) => {
    try {
      // Query backend to look up decoded payload
      const data = await apiRequest('/medicines/scan', {
        method: 'POST',
        body: { qrCodeData: text }
      });

      if (data.found) {
        // Direct match found
        navigate(`/medicines/${data.medicine._id}`);
      } else if (data.medicineDetails) {
        // Known structure, redirect to add form with params
        const details = data.medicineDetails;
        navigate(`/medicines/add?name=${encodeURIComponent(details.name)}&dosage=${encodeURIComponent(details.dosage)}&instructions=${encodeURIComponent(details.instructions)}&prescribedBy=${encodeURIComponent(details.prescribedBy)}`);
      } else {
        // Generic QR code, pre-fill title
        navigate(`/medicines/add?name=${encodeURIComponent(text)}`);
      }
    } catch (err) {
      alert(`Scan processing failure: ${err.message}`);
      // Restart scanner if request fails
      startScanner();
    }
  };

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">QR Code Scanner</h1>
          <p className="text-sm text-slate-500">Scan medicine packaging tags to locate or add records.</p>
        </div>
      </div>

      {scanError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 flex items-start gap-3">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">Hardware Connection Failed</p>
            <p className="text-xs text-red-600 mt-1">{scanError}</p>
          </div>
        </div>
      )}

      {/* Camera box */}
      <div className="relative rounded-2xl border border-slate-200 bg-slate-900 overflow-hidden shadow-lg aspect-square flex flex-col items-center justify-center">
        <div id="qr-reader-container" className="w-full h-full object-cover" />
        
        {/* Overlay targeting box */}
        {cameraActive && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-64 h-64 border-4 border-dashed border-indigo-500 rounded-xl relative">
              <span className="absolute -top-6 left-1/2 -translate-x-1/2 bg-indigo-600 text-white font-bold text-[9px] px-2 py-0.5 rounded uppercase tracking-wider">
                Align QR Code
              </span>
            </div>
          </div>
        )}

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 bg-slate-900">
            <CameraOff size={48} className="mb-3" />
            <button
              onClick={startScanner}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2 px-4 shadow-md transition"
            >
              Start Camera Scan
            </button>
          </div>
        )}
      </div>

      {/* Manual option */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center space-y-3">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Cannot scan the code?</p>
        <button
          onClick={() => navigate('/medicines/add')}
          className="w-full rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs py-2.5 transition"
        >
          Add Medicine Details Manually
        </button>
      </div>
    </div>
  );
};

export default QrScan;
