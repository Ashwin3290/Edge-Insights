import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import OrganizationSelector from '../../components/common/OrganizationSelector';
import { fullMascotUrl } from '../../utils/brandAssets';

const NiaFullMascot = globalThis.location.origin + fullMascotUrl;

/**
 * ServiceStatusLayout
 * 
 * A reusable layout wrapper for system-level interruption pages like Network Errors or Maintenance Modes.
 * Provides a dynamic radial gradient background, floating particles, a glowing animated status capsule, 
 * an indeterminate progress bar, and a background mascot overlay with mouse parallax tracking.
 *
 * @param {Object} props
 * @param {string} props.title - The main heading text.
 * @param {string} props.message - The descriptive sub-heading paragraph.
 * @param {string} props.statusText - Text displayed inside the animated status capsule.
 * @param {string} props.backgroundGradient - The CSS radial-gradient used for the full page background.
 * @param {string} props.capsuleBg - The RGBA background color for the animated capsule track.
 * @param {string} props.capsuleBorder - The RGBA border color for the animated capsule track.
 * @param {string} props.capsuleGlow - The solid color for the pulsing core dot of the capsule.
 * @param {string} props.capsuleTextColor - The solid text color for the capsule.
 * @param {string} props.progressBarColor - The color for the animated looping progress bar.
 */
const ServiceStatusLayout = ({
    title,
    message,
    statusText,
    backgroundGradient,
    capsuleBg,
    capsuleBorder,
    capsuleGlow,
    capsuleTextColor,
    progressBarColor,
}) => {
    // Generate random particles concentrated towards the center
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
            fontFamily: "'Montserrat', 'Roboto', 'Segoe UI', sans-serif",
            color: '#fff',
            background: backgroundGradient,
        }}>

            <div style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 1000 }}>
                <OrganizationSelector style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: 'white',
                    backdropFilter: 'blur(5px)'
                }} />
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
                    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Montserrat:wght@400;500;600;700;800&display=swap');

                    .particle {
                        position: inherit;
                        bottom: 400px;
                        background: radial-gradient(circle, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0) 80%);
                        border-radius: 50%;
                        pointer-events: none;
                        animation-name: particle-float;
                        animation-timing-function: linear;
                        animation-iteration-count: infinite;
                        z-index: 0;
                    }

                    @keyframes particle-float {
                        0% { transform: translateY(110vh); opacity: 0; }
                        10% { opacity: 0.6; }
                        90% { opacity: 0.6; }
                        100% { transform: translateY(-10vh); opacity: 0; }
                    }

                    @keyframes pulse-glow {
                        0%, 100% { box-shadow: 0 0 10px rgba(0, 0, 0, 0); transform: scale(1); }
                        50% { box-shadow: 0 0 20px ${capsuleGlow}; transform: scale(1.05); }
                    }

                    @keyframes progress-indeterminate {
                        0% { transform: translateX(-100%); }
                        50% { transform: translateX(20%); }
                        100% { transform: translateX(100%); }
                    }
                    
                    .premium-glass {
                         background: rgba(15, 15, 20, 0.6);
                         backdrop-filter: blur(20px);
                         -webkit-backdrop-filter: blur(20px);
                         padding: 60px 60px 60px 50px;
                         border-radius: 32px;
                         text-align: left;
                         border: 1px solid rgba(255, 255, 255, 0.08);
                         box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
                         max-width: 600px;
                         width: 90%;
                         z-index: 10;
                         position: relative;
                         display: flex;
                         flex-direction: column;
                         align-items: flex-start;
                         margin-right: auto;
                         margin-left: 8%; /* Stick to left */
                    }

                    .title-gradient {
                        background: linear-gradient(135deg, #FFFFFF 0%, #E3F2FD 50%, #B3E5FC 100%);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
                    }

                    .progress-track {
                        width: 100%;
                        height: 4px;
                        background: rgba(255,255,255,0.1);
                        border-radius: 2px;
                        overflow: hidden;
                        margin-top: 40px;
                        position: relative;
                    }

                    .progress-bar {
                        width: 50%;
                        height: 100%;
                        background: linear-gradient(90deg, transparent, ${progressBarColor}, transparent);
                        position: absolute;
                        animation: progress-indeterminate 2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
                    }

                    .mascot-wrapper {
                        position: absolute;
                        top: 50%;
                        right: 2%; /* Position on Right */
                        left: auto;
                        height: 90vh; 
                        max-height: 950px;
                        opacity: 1; /* Fully visible */
                        z-index: 1; 
                        filter: drop-shadow(0 0 40px ${capsuleGlow});
                        pointer-events: none;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        transform: translateY(-50%);
                    }

                    .mascot-inner {
                        height: 100%;
                        width: auto;
                        transition: transform 0.1s ease-out;
                    }

                    @media (max-width: 1024px) {
                        .premium-glass {
                            margin: 0 auto;
                            align-items: center;
                            text-align: center;
                            padding: 40px;
                            width: 85%;
                            backdrop-filter: blur(15px);
                        }

                        /* Centered Watermark Mascot for Mobile/Tablet */
                        .mascot-wrapper {
                            top: 50%;
                            left: 50%;
                            right: auto;
                            height: 55vh;
                            opacity: 0.15; /* Subtle watermark */
                            z-index: -1; 
                            transform: translate(-50%, -50%);
                            animation: none; /* Disable floating on mobile */
                        }
                    }

                    @media (max-width: 480px) {
                        .premium-glass {
                            width: 92%;
                            padding: 30px 20px;
                            border-radius: 24px;
                        }
                        
                        .title-gradient {
                            font-size: 28px !important;
                            margin-bottom: 15px !important;
                        }

                        .mascot-wrapper {
                            height: 40vh;
                            opacity: 0.1;
                        }
                    }
                `}
            </style>

            <div className="premium-glass">
                <h1 className="title-gradient" style={{
                    fontSize: 'clamp(32px, 5vw, 48px)',
                    fontWeight: '800',
                    marginBottom: '20px',
                    letterSpacing: '-0.02em',
                    lineHeight: '1.1',
                    textTransform: 'uppercase',
                }}>
                    {title}
                </h1>

                <p style={{
                    fontSize: '16px',
                    lineHeight: '1.7',
                    color: '#B0BEC5',
                    marginBottom: '40px',
                    fontWeight: '400',
                    maxWidth: '480px',
                    letterSpacing: '0.01em'
                }}>
                    {message}
                </p>

                {/* Status Capsule */}
                <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 20px 8px 16px',
                    background: capsuleBg,
                    borderRadius: '100px',
                    border: `1px solid ${capsuleBorder}`,
                    boxShadow: `0 0 15px ${capsuleBg}, inset 0 0 10px ${capsuleBg}`,
                    backdropFilter: 'blur(5px)',
                    marginTop: '10px'
                }}>
                    <div style={{
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: '14px'
                    }}>
                        {/* Core Dot */}
                        <span style={{
                            width: '8px',
                            height: '8px',
                            background: capsuleGlow,
                            borderRadius: '50%',
                            boxShadow: `0 0 10px ${capsuleGlow}`,
                            position: 'relative',
                            zIndex: 2
                        }}></span>
                        {/* Outer Pulse Ring */}
                        <span style={{
                            position: 'absolute',
                            width: '100%',
                            height: '100%',
                            background: capsuleBorder,
                            borderRadius: '50%',
                            animation: 'pulse-glow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                            transform: 'scale(2.5)',
                            zIndex: 1
                        }}></span>
                    </div>

                    <span style={{
                        fontSize: '12px',
                        fontWeight: '700',
                        color: capsuleTextColor,
                        letterSpacing: '1px',
                        textTransform: 'uppercase',
                        fontFamily: "'Montserrat', sans-serif"
                    }}>
                        {statusText}
                    </span>
                </div>

                {/* Decorative Progress Bar */}
                <div className="progress-track">
                    <div className="progress-bar"></div>
                </div>
            </div>

            {/* Floating Mascot Background with Mouse Tracking */}
            <div className="mascot-wrapper">
                <img
                    src={NiaFullMascot}
                    alt="Mascot Layer"
                    className="mascot-inner"
                    style={{
                        transform: `translate(${mousePos.x}px, ${mousePos.y}px)`
                    }}
                />
            </div>

            {/* Footer Copyright */}
            <div style={{
                position: 'absolute',
                bottom: '30px',
                left: 0,
                width: '100%',
                textAlign: 'center',
                color: 'rgba(255, 255, 255, 0.4)',
                fontSize: '11px',
                letterSpacing: '2px',
                fontFamily: "'Montserrat', sans-serif",
                zIndex: 20,
                fontWeight: '500',
                textShadow: '0 2px 4px rgba(0,0,0,0.5)'
            }}>
                COPYRIGHT &copy; 2026 YASH TECHNOLOGIES. ALL RIGHTS RESERVED.
            </div>

        </div>
    );
};

ServiceStatusLayout.propTypes = {
    title: PropTypes.string.isRequired,
    message: PropTypes.string.isRequired,
    statusText: PropTypes.string.isRequired,
    backgroundGradient: PropTypes.string.isRequired,
    capsuleBg: PropTypes.string.isRequired,
    capsuleBorder: PropTypes.string.isRequired,
    capsuleGlow: PropTypes.string.isRequired,
    capsuleTextColor: PropTypes.string.isRequired,
    progressBarColor: PropTypes.string.isRequired,
};

export default ServiceStatusLayout;
