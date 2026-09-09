import React, { useState, useEffect } from 'react';
import { GraduationCap, Briefcase, Users, Rocket, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import AcademicAssist from '../assets/images/HomeServicesSlider/AcademicAssist.webp';
import CorporateAstute from '../assets/images/HomeServicesSlider/CorporateAstute.webp';
import CareerSaga from '../assets/images/HomeServicesSlider/CareerSaga.webp';
import Collaborations from '../assets/images/HomeServicesSlider/Collaborations.webp';

const services = [
  {
    title: 'Academic Assist',
    description: 'Empowering students with comprehensive academic support for a brighter future.',
    image: AcademicAssist,
    icon: <GraduationCap className="w-10 h-10 mb-2 text-white drop-shadow-md" />,
  },
  {
    title: 'Corporate Astute',
    description: 'Providing expert IT consultancy to optimize and streamline corporate operations.',
    image: CorporateAstute,
    icon: <Briefcase className="w-10 h-10 mb-2 text-white drop-shadow-md" />,
  },
  {
    title: 'Career Saga',
    description: 'Guiding professionals on their career journey with personalized, strategic advice.',
    image: CareerSaga,
    icon: <Rocket className="w-10 h-10 mb-2 text-white drop-shadow-md" />,
  },
  {
    title: 'Collaborations',
    description: 'Fostering partnerships to drive innovation and achieve shared goals in research.',
    image: Collaborations,
    icon: <Users className="w-10 h-10 mb-2 text-white drop-shadow-md" />,
  },
];

const ServiceSlider = () => {
  const [hovered, setHovered] = useState(null);
  const [dynamicServices, setDynamicServices] = useState([]);
  const [loading, setLoading] = useState(true);

  const API_BASE = process.env.REACT_APP_API_URL ? `${process.env.REACT_APP_API_URL}/api` : 'http://localhost:5000/api';

  useEffect(() => {
      const fetchDynamicServices = async () => {
          try {
              const res = await fetch(`${API_BASE}/dynamic-services`);
              const data = await res.json();
              if (data.success) {
                  setDynamicServices(data.data);
              }
          } catch (error) {
              console.error("Error fetching dynamic services:", error);
          } finally {
              setLoading(false);
          }
      };
      fetchDynamicServices();
  }, [API_BASE]);

  return (
    <section className="w-full bg-white py-16 px-4 sm:px-8 lg:px-8 bg-blue-300/10 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <span className="text-peptides-color-brown text-base font-semibold tracking-widest mb-2 uppercase block">Our Services</span>
          <h2 className="text-3xl sm:text-5xl font-bold text-[#0F2920] mb-4">We Offer a Wide Range of <br className="hidden sm:block" /> Academic Support Services</h2>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-8">
          
          {/* Left Column: Existing Slider */}
          <div className="relative w-full overflow-hidden flex flex-col">
            <h3 className="text-2xl font-bold text-[#0F2920] mb-6 border-b-2 border-blue-500 pb-2 inline-block w-fit">Core Services</h3>
            <div className="relative w-full overflow-hidden">
                <div className="flex w-max animate-marquee hover:[animation-play-state:paused] gap-6 py-4 px-2">
                {[...services, ...services].map((service, idx) => {
                    const isHovered = hovered === idx;
                    return (
                    <div key={idx} className="w-[320px] shrink-0">
                        <div
                        className="relative group rounded-2xl overflow-hidden shadow-lg bg-white flex flex-col transition-transform duration-500 h-[400px] w-full"
                        onMouseEnter={() => setHovered(idx)}
                        onMouseLeave={() => setHovered(null)}
                        >
                        <img src={service.image} alt={service.title} className="w-full h-full object-cover object-center" />
                        <div className={`absolute inset-0 bg-gradient-to-t from-black/90 to-black/40 ${isHovered ? 'opacity-0' : 'opacity-100'} transition-all duration-300`}></div>
                        <div className={`absolute inset-0 flex flex-col justify-end items-start p-6 ${isHovered ? 'opacity-0 scale-95' : 'opacity-100 scale-100'} transition-all duration-300`}>
                            <div className="z-10">
                            <div>{service.icon}</div>
                            <h3 className="text-xl font-semibold text-white mt-2 drop-shadow-md">{service.title}</h3>
                            </div>
                        </div>
                        <AnimatePresence>
                            {isHovered && (
                            <motion.div
                                initial={{ opacity: 0, y: 50 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 50 }}
                                transition={{ duration: 0.4 }}
                                className="absolute inset-0 flex items-center justify-center p-4"
                            >
                                <motion.div className="bg-white rounded-2xl shadow-xl p-6 flex flex-col items-center w-full mx-auto">
                                <div className="mb-2 text-blue-600">
                                    {React.cloneElement(service.icon, { className: 'w-10 h-10 mb-2 text-blue-600' })}
                                </div>
                                <h3 className="text-xl font-bold text-gray-800 mb-2 leading-tight text-center">{service.title}</h3>
                                <p className="text-sm text-gray-600 text-center leading-relaxed">
                                    {service.description}
                                </p>
                                </motion.div>
                            </motion.div>
                            )}
                        </AnimatePresence>
                        </div>
                    </div>
                    );
                })}
                </div>
            </div>
          </div>

          {/* Right Column: Dynamic Ticker */}
          <div className="relative w-full flex flex-col">
             <h3 className="text-2xl font-bold text-[#0F2920] mb-6 border-b-2 border-green-500 pb-2 inline-block w-fit">Ongoing Services & Events</h3>
             <div className="relative h-[400px] overflow-hidden bg-white/50 rounded-2xl p-4 shadow-inner border border-blue-100">
                 {loading ? (
                     <div className="flex items-center justify-center h-full text-gray-500">Loading events...</div>
                 ) : dynamicServices.length === 0 ? (
                     <div className="flex items-center justify-center h-full text-gray-500">No ongoing services at the moment.</div>
                 ) : (
                     <div className="absolute inset-0 overflow-hidden group">
                         <div className="flex flex-col gap-4 p-4 animate-marquee-vertical group-hover:[animation-play-state:paused]">
                            {[...dynamicServices, ...dynamicServices].map((ds, idx) => (
                                <Link 
                                    to={`/service/${ds._id}`} 
                                    key={idx}
                                    className="block bg-white p-5 rounded-xl shadow-sm border border-gray-100 hover:shadow-md hover:border-blue-300 transition-all transform hover:-translate-y-1"
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <h4 className="text-lg font-bold text-gray-800">{ds.title}</h4>
                                        <span className="text-xs font-semibold px-2 py-1 bg-blue-50 text-blue-600 rounded-full shrink-0 mt-1">
                                            {ds.mediaType !== 'none' ? 'Media Attached' : 'Details'}
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600 line-clamp-2 mb-3">
                                        {ds.summary}
                                    </p>
                                    <div className="flex items-center text-sm font-medium text-blue-600 group-hover:text-blue-700">
                                        Learn more <ArrowRight size={16} className="ml-1" />
                                    </div>
                                </Link>
                            ))}
                         </div>
                     </div>
                 )}
             </div>
          </div>

        </div>
      </div>
      <style>{`
          @keyframes marqueeVertical {
              0% { transform: translateY(0); }
              100% { transform: translateY(-50%); }
          }
          .animate-marquee-vertical {
              animation: marqueeVertical 30s linear infinite;
          }
      `}</style>
    </section>
  );
};

export default ServiceSlider;