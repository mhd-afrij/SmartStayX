import React, { useState } from 'react';
import { useAppContext } from '../context/useAppContext';
import { toast } from 'react-hot-toast';
import Title from './Title';

// ServicePortal — Room service request portal modal (housekeeping, maintenance, etc.)
const ServicePortal = ({ roomId, hotelId, onClose }) => {
    const { axios, getToken } = useAppContext();
    const [serviceType, setServiceType] = useState('Housekeeping');
    const [requestDetails, setRequestDetails] = useState('');
    const [loading, setLoading] = useState(false);

    // Submit a new service request to the API
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const token = await getToken();
            const { data } = await axios.post('/api/services/request', {
                serviceType,
                requestDetails,
                roomId,
                hotelId
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (data.success) {
                toast.success(data.message);
                onClose();
            } else {
                toast.error(data.message);
            }
        } catch (error) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-panel border border-line rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in duration-300">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-ivory">Room Service</h2>
                    <button onClick={onClose} aria-label="Close service portal" className="text-muted hover:text-ivory transition">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-sm font-semibold text-ivory mb-2">How can we help you?</label>
                        <div className="grid grid-cols-2 gap-3">
                            {['Housekeeping', 'Maintenance', 'Room Service', 'Other'].map((type) => (
                                <button
                                    key={type}
                                    type="button"
                                    onClick={() => setServiceType(type)}
                                    className={`py-3 px-4 rounded-xl text-sm font-medium transition-all ${
                                        serviceType === type
                                        ? 'bg-gold text-on-accent shadow-lg'
                                        : 'bg-sunken text-muted border border-line hover:text-ivory'
                                    }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-ivory mb-2">Additional Details (Optional)</label>
                        <textarea
                            value={requestDetails}
                            onChange={(e) => setRequestDetails(e.target.value)}
                            placeholder="e.g. Please bring extra towels or the AC is not cooling..."
                            className="w-full h-32 px-4 py-3 rounded-xl border border-line bg-sunken focus:border-gold focus:ring-2 focus:ring-gold/20 outline-none transition resize-none text-ivory placeholder:text-muted"
                        />
                    </div>

                    <button
                        disabled={loading}
                        className={`w-full py-4 rounded-xl font-bold transition-all shadow-lg ${
                            loading ? 'bg-sunken text-muted cursor-not-allowed' : 'bg-gold text-on-accent hover:opacity-90 active:scale-[0.98]'
                        }`}
                    >
                        {loading ? 'Submitting...' : 'Submit Request'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ServicePortal;
