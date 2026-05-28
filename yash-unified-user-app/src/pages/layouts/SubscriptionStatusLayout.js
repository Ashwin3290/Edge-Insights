import React, { useEffect, useState } from 'react';
import { Button } from 'antd';
import PropTypes from 'prop-types';
import { LockOutlined, HomeOutlined } from '@ant-design/icons';
import OrganizationSelector from '../../components/common/OrganizationSelector';
import keycloak from '../../utils/keycloak';
import { fullMascotUrl } from '../../utils/brandAssets';

const NiaFullMascot = globalThis.location.origin + fullMascotUrl;

/**
 * SubscriptionStatusLayout
 * 
 * A reusable layout wrapper used for licensing, trial limits, and subscription expiration scenarios.
 * Displays a light premium glass-morphism card along with fixed utility actions (Go to Home, Switch Org),
 * and features a separated, animated mascot layout on the right side.
 *
 * @param {Object} props
 * @param {string} props.title - The main subscription-related heading text.
 * @param {string} props.message - The detailed message explaining the subscription block.
 */
const SubscriptionStatusLayout = ({ title, message }) => {
    // Generate random particles
    const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
    const particles = Array.from({ length: 40 }, (_, i) => {
        const r1 = rand();
        const r2 = rand();
        const centerBias = (r1 + r2) / 2;

        return {
            id: i,
            left: `${centerBias * 100}%`,
            size: `${rand() * 4 + 2}px`,
            duration: `${rand() * 20 + 20}s`,
            delay: `-${rand() * 40}s`
        };
    });

    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const handleMouseMove = (e) => {
            const { innerWidth, innerHeight } = globalThis;
            const x = (e.clientX - innerWidth / 2) / 25;
            const y = (e.clientY - innerHeight / 2) / 25;
            setMousePos({ x, y });
        };
        globalThis.addEventListener('mousemove', handleMouseMove);
        return () => globalThis.removeEventListener('mousemove', handleMouseMove);
    }, []);

    const handleLogout = async () => {
        try {
            // Keycloak logout
            if (keycloak.authenticated) {
                keycloak.logout({
                    redirectUri: globalThis.location.origin
                });
            }
        } catch (error) {
            console.error("Logout failed:", error);
        }
    };

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            color: '#1f2937',
            background: 'radial-gradient(ellipse at center, #ffffff 0%, #f5f3ff 50%, #ede9fe 100%)',
        }}>

            <div style={{ position: 'fixed', top: '24px', right: '24px', zIndex: 1000 }}>
                <OrganizationSelector
                    style={{
                        marginBottom: '0px',
                        boxShadow: '0 4px 6px rgba(126, 34, 206, 0.2)',
                        border: 'none',
                        color: 'white',
                        background: 'linear-gradient(135deg, #7e22ce 0%, #6b21a8 100%)'
                    }}
                />
            </div>

            {/* Background Particles */}
            {particles.map((p) => (
                <div
                    key={p.id}
                    className="particle"
                    style={{
                        left: p.left,
                        width: p.size,
                        height: p.size,
                        animationDuration: p.duration,
                        animationDelay: p.delay
                    }}
                />
            ))}

            <style>
                {`
                    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');

                    .particle {
                        position: inherit;
                        bottom: 400px;
                        background: radial-gradient(circle, rgba(139, 92, 246, 0.3) 0%, rgba(255,255,255,0) 80%);
                        border-radius: 50%;
                        pointer-events: none;
                        animation-name: particle-float;
                        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
                        animation-iteration-count: infinite;
                        z-index: 0;
                    }

                    @keyframes particle-float {
                        0% { transform: translateY(110vh); opacity: 0; }
                        20% { opacity: 0.6; }
                        80% { opacity: 0.6; }
                        100% { transform: translateY(-10vh); opacity: 0; }
                    }
                    
                    .content-container {
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 80px;
                        z-index: 10;
                        width: 100%;
                        max-width: 1400px;
                        padding: 0 40px;
                        position: relative;
                    }

                    .premium-glass {
                         background: rgba(255, 255, 255, 0.75);
                         backdrop-filter: blur(40px);
                         -webkit-backdrop-filter: blur(40px);
                         padding: 56px;
                         border-radius: 24px;
                         width: 100%;
                         max-width: 480px;
                         border: 1px solid rgba(255, 255, 255, 0.8);
                         box-shadow: 
                            0 20px 50px -10px rgba(0, 0, 0, 0.1), 
                            inset 0 0 0 1px rgba(255, 255, 255, 0.6);
                         display: flex;
                         flex-direction: column;
                         align-items: center;
                         text-align: center;
                         transition: transform 0.3s ease;
                    }
                    
                    .premium-glass:hover {
                        transform: translateY(-2px);
                        box-shadow: 0 25px 50px -12px rgba(124, 58, 237, 0.15);
                    }

                    .mascot-parallax-wrapper {
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        z-index: 5;
                        position: relative;
                    }

                    .mascot-parallax-wrapper::before {
                        content: '';
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        transform: translate(-50%, -50%);
                        width: 90%;
                        height: 90%;
                        background: radial-gradient(circle, rgba(139, 92, 246, 0.6) 0%, rgba(139, 92, 246, 0) 70%);
                        filter: blur(80px);
                        z-index: -1;
                        border-radius: 50%;
                        pointer-events: none;
                    }

                    .mascot-visible {
                        height: 80vh;
                        max-height: 800px;
                        width: auto;
                        filter: drop-shadow(0 20px 40px rgba(124, 58, 237, 0.2));
                        animation: mascot-float-flip 6s ease-in-out infinite;
                        object-fit: contain;
                    }

                    @keyframes mascot-float-flip {
                         0% { transform: translateY(0px); }
                         50% { transform: translateY(-15px); }
                         100% { transform: translateY(0px); }
                    }

                    .title-gradient {
                        background: linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        filter: drop-shadow(0 2px 4px rgba(168, 85, 247, 0.1));
                    }

                    .action-container {
                        display: flex;
                        flex-direction: row;
                        justify-content: center;
                        width: 100%;
                        gap: 16px;
                    }

                    .action-btn {
                        height: 48px;
                        border-radius: 12px;
                        font-weight: 600;
                        font-family: 'Inter', sans-serif;
                        letter-spacing: 0.3px;
                        font-size: 15px;
                        transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                        width: 100%;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                    }
                    
                    .action-btn:hover {
                        transform: translateY(-1px);
                        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    }

                    .btn-primary {
                        background: linear-gradient(135deg, #7e22ce 0%, #6b21a8 100%);
                        border: none;
                        color: white !important;
                        box-shadow: 0 4px 6px rgba(126, 34, 206, 0.2);
                    }
                    
                    .btn-primary:hover {
                        background: linear-gradient(135deg, #9333ea 0%, #7e22ce 100%) !important;
                    }

                    .btn-secondary {
                        background: white;
                        color: #4b5563 !important;
                        border: 1px solid #e5e7eb !important;
                    }
                    
                    .btn-secondary:hover {
                        border-color: #d1d5db !important;
                        background: #f9fafb !important;
                        color: #111 !important;
                    }

                    @media (max-width: 1200px) {
                        .content-container {
                            gap: 40px;
                             max-width: 1000px;
                        }
                         .mascot-visible {
                            height: 60vh;
                        }
                    }

                    @media (max-width: 900px) {
                         .content-container {
                            flex-direction: column-reverse;
                            gap: 40px;
                        }
                        
                        .mascot-parallax-wrapper {
                            display: none;
                        }
                        
                         .premium-glass {
                            max-width: 500px;
                        }
                    }

                    @media (max-width: 600px) {
                        .premium-glass {
                            width: 100%;
                            padding: 32px 24px;
                            border-radius: 20px;
                            max-width: none;
                        }
                        
                        .title-gradient {
                            font-size: 26px !important;
                        }
                        
                        .action-container {
                            flex-direction: column;
                            gap: 12px;
                        }
                    }
                `}
            </style>

            <div className="content-container">
                <div className="premium-glass">
                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '50%',
                        background: 'radial-gradient(circle at center, rgba(139, 92, 246, 0.1), rgba(255,255,255,0.5))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '28px',
                        border: '1px solid rgba(139, 92, 246, 0.2)',
                        boxShadow: '0 4px 20px rgba(124, 58, 237, 0.1)'
                    }}>
                        <LockOutlined style={{ fontSize: '24px', color: '#7c3aed' }} />
                    </div>

                    <h1 className="title-gradient" style={{
                        fontSize: '32px',
                        fontWeight: '700',
                        marginBottom: '12px',
                        letterSpacing: '-0.02em',
                        lineHeight: '1.2',
                        fontFamily: "'Inter', sans-serif"
                    }}>
                        {title}
                    </h1>

                    <p style={{
                        fontSize: '16px',
                        lineHeight: '1.6',
                        color: '#4b5563',
                        marginBottom: '36px',
                        fontWeight: '500',
                        maxWidth: '420px',
                        margin: '0 auto 36px auto'
                    }}>
                        {message}
                    </p>

                    <div className="action-container" style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
                        <OrganizationSelector
                            className="action-btn btn-secondary"
                            style={{
                                width: '100%',
                                height: '48px',
                                borderRadius: '12px',
                                fontWeight: '600',
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center'
                            }}
                        >
                            Switch Organization
                        </OrganizationSelector>

                        <Button
                            className="action-btn btn-primary"
                            icon={<HomeOutlined />}
                            onClick={handleLogout}
                            style={{ width: '100%' }}
                        >
                            Go to Home
                        </Button>
                    </div>
                </div>

                <div
                    className="mascot-parallax-wrapper"
                    style={{
                        transform: `translate(${mousePos.x / 20}px, ${mousePos.y / 20}px)`
                    }}
                >
                    <img
                        src={NiaFullMascot}
                        alt="Current Mascot"
                        className="mascot-visible"
                    />
                </div>
            </div>

            <div style={{
                position: 'absolute',
                bottom: '24px',
                width: '100%',
                textAlign: 'center',
                color: '#6b7280',
                fontSize: '11px',
                letterSpacing: '0.5px',
                fontWeight: '500',
                fontFamily: "'Inter', sans-serif",
                zIndex: 20,
            }}>
                COPYRIGHT &copy; 2026 YASH TECHNOLOGIES. ALL RIGHTS RESERVED.
            </div>
        </div>
    );
};

SubscriptionStatusLayout.propTypes = {
    title: PropTypes.string.isRequired,
    message: PropTypes.string.isRequired
};

export default SubscriptionStatusLayout;
