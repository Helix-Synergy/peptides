import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Calendar, FileText, Download } from 'lucide-react';
import SEO from '../components/SEO';
import LoadingScreen from '../components/LoadingScreen/LoadingScreen';

const ServiceDetailPage = () => {
    const { id } = useParams();
    const [service, setService] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const API_BASE = process.env.REACT_APP_API_URL ? `${process.env.REACT_APP_API_URL}/api` : 'http://localhost:5000/api';

    useEffect(() => {
        const fetchService = async () => {
            try {
                const response = await fetch(`${API_BASE}/dynamic-services/${id}`);
                const data = await response.json();
                
                if (data.success) {
                    setService(data.data);
                } else {
                    setError('Service not found');
                }
            } catch (err) {
                console.error(err);
                setError('Failed to fetch service details');
            } finally {
                setLoading(false);
            }
        };

        fetchService();
    }, [id, API_BASE]);

    if (loading) return <LoadingScreen />;
    
    if (error || !service) {
        return (
            <div className="min-h-screen pt-32 pb-16 flex flex-col items-center justify-center bg-gray-50">
                <FileText size={64} className="text-gray-300 mb-4" />
                <h2 className="text-2xl font-bold text-gray-700 mb-2">Oops!</h2>
                <p className="text-gray-500 mb-6">{error || 'Service not found'}</p>
                <Link to="/" className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                    Go Back Home
                </Link>
            </div>
        );
    }

    // Helper to get full URL for media
    const getMediaUrl = (path) => {
        if (!path) return '';
        if (path.startsWith('http')) return path;
        const baseUrl = API_BASE.replace('/api', '');
        return `${baseUrl}/${path.replace(/\\/g, '/')}`;
    };

    return (
        <div className="min-h-screen bg-gray-50 pt-24 pb-16">
            <SEO title={service.title} description={service.summary} />
            
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Back Button */}
                <Link to="/" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium mb-8 transition-colors">
                    <ArrowLeft size={18} /> Back to Services
                </Link>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    {/* Header Section */}
                    <div className="p-8 border-b border-gray-100">
                        <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                            <Calendar size={16} />
                            {new Date(service.createdAt).toLocaleDateString('en-US', {
                                year: 'numeric', month: 'long', day: 'numeric'
                            })}
                        </div>
                        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4 leading-tight">
                            {service.title}
                        </h1>
                        <p className="text-lg text-gray-600 leading-relaxed">
                            {service.summary}
                        </p>
                    </div>

                    {/* Media Section */}
                    {service.mediaType !== 'none' && service.mediaUrl && (
                        <div className="bg-gray-100">
                            {service.mediaType === 'image' && (
                                <img 
                                    src={getMediaUrl(service.mediaUrl)} 
                                    alt={service.title} 
                                    className="w-full h-auto max-h-[500px] object-cover"
                                />
                            )}
                            {service.mediaType === 'video' && (
                                <video 
                                    controls 
                                    className="w-full max-h-[500px] bg-black"
                                >
                                    <source src={getMediaUrl(service.mediaUrl)} type="video/mp4" />
                                    Your browser does not support the video tag.
                                </video>
                            )}
                            {service.mediaType === 'pdf' && (
                                <div className="p-8 flex flex-col items-center justify-center bg-gray-50 border-b border-gray-100">
                                    <FileText size={48} className="text-red-500 mb-4" />
                                    <h3 className="text-lg font-semibold text-gray-800 mb-2">Attached Document</h3>
                                    <div className="flex gap-4">
                                        <a 
                                            href={getMediaUrl(service.mediaUrl)} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm"
                                        >
                                            <FileText size={18} /> View PDF
                                        </a>
                                        <a 
                                            href={getMediaUrl(service.mediaUrl)} 
                                            download
                                            className="inline-flex items-center gap-2 px-6 py-2.5 bg-white text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium shadow-sm"
                                        >
                                            <Download size={18} /> Download
                                        </a>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Detailed Content Section */}
                    {service.detailedContent && (
                        <div className="p-8 prose prose-lg prose-blue max-w-none">
                            <div dangerouslySetInnerHTML={{ __html: service.detailedContent }} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ServiceDetailPage;
