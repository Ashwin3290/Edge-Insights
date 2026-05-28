import React, { useEffect, useState } from 'react';
import { Typography } from 'antd';
import PropTypes from 'prop-types';
import { botLogo as nia_bot_logo } from '../utils/brandAssets';
import OrganizationSelector from '../components/common/OrganizationSelector';

const { Paragraph } = Typography;

const BlankPage = ({ content }) => {
    // Dynamic Content defaults
    const targetDate = content?.launch_date;
    const titleText = content?.title;
    const subText = content?.sub_text; // Hidden "Nia" reference for mystery
    const dateDisplay = content?.date_display;

    const calculateTimeLeft = () => {
        if (targetDate) {
            const difference = +new Date(targetDate) - Date.now();
            if (difference > 0) {
                return {
                    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
                    hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
                    minutes: Math.floor((difference / 1000 / 60) % 60),
                    seconds: Math.floor((difference / 1000) % 60)
                };
            }
        }
        return {};
    };

    const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());
    useEffect(() => {
        const timer = setTimeout(() => {
            const newTime = calculateTimeLeft();
            setTimeLeft(newTime);

            // Auto-refresh when countdown finishes (only if a date was set)
            if (targetDate && Object.keys(newTime).length === 0) {
                globalThis.location.reload();
            }
        }, 1000);
        return () => clearTimeout(timer);
    });

    const timeLabels = {
        days: "Days",
        hours: "Hours",
        minutes: "Minutes",
        seconds: "Seconds"
    };

    // Always show all segments for stability
    const intervals = ['days', 'hours', 'minutes', 'seconds'];

    // Generate random particles concentrated towards the center
    const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
    const particles = new Array(80).fill(null).map((_, i) => {
        // Generate a random number biased towards 50%
        // Using a simple technique: average of two random numbers to create a bell-curve-like distribution
        const r1 = rand();
        const r2 = rand();
        const centerBias = (r1 + r2) / 2;

        return {
            id: i,
            left: `${centerBias * 100}%`,
            size: `${rand() * 4 + 2}px`, // Reduced: 2px to 6px
            duration: `${rand() * 20 + 20}s`, // Smoother/Slower: 20s to 40s duration
            delay: `-${rand() * 40}s` // Negative delay to start mid-animation
        };
    });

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
            // Matched background gradient: Deep dark corners, vibrant purple center-top light source
            // background: 'linear-gradient(to top, #ff82f5 0%, #c782f8 33%, #4693f1 90%, #72ddf7 100%)',

            background: 'radial-gradient(circle at 50% -20%, #8E24AA 0%, #4A148C 30%, #311B92 60%, #000000 100%)',
        }}>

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

            {/* CSS Animation Styles */}
            <style>
                {`
                    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Montserrat:wght@400;600;700;900&display=swap');

                    @keyframes float {
                        0% { transform: translateY(0px); }
                        50% { transform: translateY(-10px); }
                        100% { transform: translateY(0px); }
                    }

                    @keyframes shimmer {
                        0% { background-position: -200% center; }
                        100% { background-position: 200% center; }
                    }

                    @keyframes particle-float {
                        0% { transform: translateY(110vh); opacity: 0; }
                        10% { opacity: 0.6; }
                        90% { opacity: 0.6; }
                        100% { transform: translateY(-10vh); opacity: 0; }
                    }

                    @keyframes pulse-soft {
                        0%, 100% { transform: scale(1); opacity: 0.5; }
                        50% { transform: scale(1.05); opacity: 0.8; }
                    }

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

                    .mascot-float {
                        animation: float 6s ease-in-out infinite;
                        filter: drop-shadow(0 0 25px rgba(123, 31, 162, 0.6)); /* Nia Purple Glow */
                    }

                    @keyframes pulse-glow {
                        0%, 100% {
                            // filter: grayscale(100%) brightness(0) invert(1) drop-shadow(0 0 15px rgba(255, 255, 255, 0.4)) 
                                    drop-shadow(0 0 30px rgba(156, 39, 176, 0.3)) 
                                    drop-shadow(0 0 60px rgba(33, 150, 243, 0.2));
                        }
                        50% {
                            // filter: grayscale(1) brightness(0) invert(1) drop-shadow(0 0 25px rgba(255, 255, 255, 0.5)) 
                                    drop-shadow(0 0 50px rgba(156, 39, 176, 0.4)) 
                                    drop-shadow(0 0 90px rgba(33, 150, 243, 0.3));
                        }
                    }

                    .mascot-glow-anim {
                        animation: pulse-glow 1s ease-in-out infinite alternate;
                    }

                    .title-shimmer {
                        /* Classic Golden/Cream Gradient */
                        background: linear-gradient(to right, #bf953f, #fcf6ba, #b38728, #fbf5b7, #aa771c);
                        background-size: 200% auto;
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        animation: shimmer 5s linear infinite;
                        font-family: 'Playfair Display', serif;
                        font-style: normal;
                    }

                    .countdown-box {
                        background: rgba(0, 0, 0, 0.7); /* Black/Dark Glass */
                        width: 100px; 
                        height: 75px; 
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        font-family: 'Montserrat', sans-serif;
                        font-size: 45px; 
                        font-weight: 700; /* Bold */
                        color: #ffffff;
                        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5); 
                        backdrop-filter: blur(12px);
                        -webkit-backdrop-filter: blur(12px);
                        
                        /* Gradient Border Effect */
                        border: 2px solid transparent; 
                        background-image: linear-gradient(rgba(0,0,0,0.8), rgba(0,0,0,0.8)), linear-gradient(to bottom right, #7b1fa2, #2979ff);
                        background-origin: border-box;
                        background-clip: content-box, border-box;

                        position: relative;
                        border-radius: 12px; 
                        transition: all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
                        overflow: hidden; 
                    }

                    .countdown-val {
                         position: relative;
                         z-index: 2; 
                         text-shadow: 0 2px 10px rgba(0,0,0,0.5);
                         line-height: 1;
                         color: #ffffff; /* Solid White */
                    }
                    
                    .countdown-box:hover {
                         transform: translateY(-5px);
                         box-shadow: 0 15px 40px rgba(123, 31, 162, 0.4);
                         /* Brighter Gradient on Hover */
                         background-image: linear-gradient(rgba(0,0,0,0.9), rgba(0,0,0,0.9)), linear-gradient(to bottom right, #d500f9, #2962ff);
                    }

                    /* Removed split line for cleaner modern look */
                    .countdown-box::after {
                        display: none;
                    }

                    .countdown-label {
                        font-family: 'Montserrat', sans-serif;
                        font-size: 11px; 
                        text-transform: uppercase;
                        letter-spacing: 2px;
                        color: #ffffff; /* White */
                        margin-top: 10px;
                        font-weight: 700;
                        text-shadow: 0 0 10px rgba(255, 255, 255, 0.8), 0 0 20px rgba(255, 255, 255, 0.4);
                    }

                    .title-container {
                        position: relative;
                        padding: 15px 40px;
                        margin-bottom: 0vh; 
                        display: inline-block;
                    }
                    
                    /* Classic elegant separators for title */
                    .title-container::before, .title-container::after {
                        content: '';
                        position: absolute;
                        left: 50%;
                        transform: translateX(-50%);
                        width: 100px;
                        height: 1px;
                        background: radial-gradient(circle, #b38728 0%, transparent 100%);
                    }
                    .title-container::before { top: 0; }
                    .title-container::after { bottom: 0; }

                    /* Responsive Classes */
                    .mascot-layer {
                        width: 35vw;
                    }
                    .logo-img {
                        height: 40vh;
                        max-height: 450px;
                        display: block;
                        margin: 0 auto 0vh auto;
                        opacity: 1;
                        // filter: grayscale(100%) brightness(0) invert(1);
                        // transform: scaleX(-1);
                    }
                    .main-title {
                        font-size: clamp(24px, 4vw, 48px); /* Reduced size */
                        letter-spacing: 12px; /* Slight reduction in spacing too */
                    }
                    .separator-col {
                        font-size: 42px;
                        font-weight: 700;
                        color: #ffffff;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        height: 90px; /* Match desktop box height */
                        padding-bottom: 12px; /* Align visually with numbers */
                        text-shadow: 0 0 10px rgba(255, 255, 255, 1), 0 0 20px rgba(255, 255, 255, 0.8), 0 0 30px #d500f9;
                        animation: pulse-soft 2s infinite;
                    }

                    /* Mobile Responsive Styles */
                    @media (max-width: 768px) {
                        .countdown-box {
                            width: 70px;
                            height: 55px;
                            font-size: 28px;
                            border-radius: 10px;
                        }
                        .countdown-label {
                            font-size: 9px;
                            letter-spacing: 1px;
                            margin-top: 5px;
                        }
                        .mascot-layer {
                            width: 70vw; /* Bigger on mobile to be visible */
                            opacity: 0.4; /* Slightly more fade on mobile */
                        }
                        .logo-img {
                           height: 30vh;
                           max-height: 300px;
                           margin: 0 auto 0vh auto;
                        }
                        .title-container {
                            padding: 10px 20px;
                            margin-top: -2vh !important;
                        }
                        .separator-col {
                            font-size: 28px;
                            height: 55px; /* Match mobile box height */
                            padding-bottom: 8px;
                            width: 10px; /* Minimize width taken */
                             text-shadow: 0 0 5px rgba(255, 255, 255, 1), 0 0 10px #d500f9;
                        }
                        .main-title {
                            font-size: 20px !important; /* Force smaller size */
                            letter-spacing: 4px !important; /* Reduce spacing */
                        }
                        .title-container::before, .title-container::after {
                            width: 60px;
                        }
                         .box-entry {
                             margin-bottom: 2vh !important; 
                         }
                    /* Large Screen Optimizations */
                    @media (min-width: 1600px) {
                        .logo-img {
                            height: 45vh;
                            max-height: 600px; /* Allow bigger mascot on 4K/Large screens */
                        }
                        .main-title {
                            font-size: 56px; /* Larger title for big screens */
                        }
                        /* Footer adjustments via class if it had one, but effectively content scaling handles it */
                    }
                `}
            </style>

            <div
                className="fade-in-up"
                style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: '1200px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1,
                    textAlign: 'center',
                    padding: '0 20px',
                    marginTop: '5vh',
                    paddingBottom: '60px' // Added buffer for fixed footer
                }}
            >
                {/* Glow Background for the center area */}
                <div className="glow-effect"></div>

                {/* Title - Moved to Top */}
                <div className="title-container box-entry" style={{
                    animationDelay: '0s',
                    marginBottom: '1vh',
                    marginTop: '0vh',
                    zIndex: 10,
                    position: 'relative'
                }}>
                    <h1 className="title-shimmer main-title" style={{
                        margin: 0,
                        textTransform: 'uppercase',
                        lineHeight: '1',
                    }}>
                        {titleText}
                    </h1>
                </div>

                {/* Full Mascot Image - Moved Above Countdown */}
                <img
                    src={nia_bot_logo}
                    alt="Nia Bot Logo"
                    className="logo-img mascot-glow-anim"
                />

                {/* Countdown */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                    marginBottom: '2vh', // Reduced margin
                    gap: '15px', // Reduced gap
                    perspective: '1000px',
                    paddingTop: '0px'
                }}>
                    {intervals.map((interval, index) => {
                        const value = timeLeft[interval] === undefined ? 0 : timeLeft[interval];
                        return (
                            <React.Fragment key={interval}>
                                <div className="box-entry" style={{ animationDelay: `${0.6 + index * 0.1}s`, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                    <div className="countdown-box">
                                        <span className="countdown-val">{value.toString().padStart(2, '0')}</span>
                                    </div>
                                    <span className="countdown-label">{timeLabels[interval]}</span>
                                </div>
                                {index < intervals.length - 1 && (
                                    <div className="box-entry separator-col" style={{ animationDelay: `${0.6 + index * 0.1}s` }}>
                                        :
                                    </div>
                                )}
                            </React.Fragment>
                        );
                    })}
                </div>

                {/* Launch Date */}
                <div className="box-entry" style={{
                    animationDelay: '0.8s',
                    marginBottom: '1vh',
                    fontSize: 'clamp(12px, 1.5vw, 16px)',
                    fontWeight: '700',
                    letterSpacing: '4px',
                    color: '#e0e0e0',
                    textShadow: '0 2px 4px rgba(0,0,0,0.5)',
                    textTransform: 'uppercase'
                }}>
                    {dateDisplay}
                </div>

                {/* Subtext Content - Moved Below Date */}
                <div className="box-entry" style={{
                    marginBottom: '0vh', // Changed from 8vh to 0vh since it is now bottom
                    marginTop: '2vh', // Adjusted margin
                    animationDelay: '0.2s',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    position: 'relative'
                }}>

                    {/* Subtext */}
                    <Paragraph className="box-entry" style={{
                        fontSize: 'clamp(8px, 1.2vw, 12px)', // Further reduced font size
                        color: '#e0e0e0',
                        marginBottom: '0',
                        maxWidth: '600px',
                        margin: '0 auto',
                        letterSpacing: '2px',
                        textTransform: 'uppercase',
                        fontWeight: '400',
                        textShadow: '0 2px 4px rgba(0,0,0,0.5)',
                        animationDelay: '0.4s'
                    }}>
                        {subText}
                    </Paragraph>
                </div>

                {/* Action */}
                <div style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 1000 }}>
                    <OrganizationSelector style={{
                        background: 'rgba(255, 255, 255, 0.1)',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        color: 'white',
                        backdropFilter: 'blur(5px)'
                    }} />
                </div>

            </div>

            {/* Footer Copyright */}
            <div style={{
                position: 'fixed', // Changed to fixed as requested
                bottom: '20px',
                left: 0,
                width: '100%',
                textAlign: 'center',
                color: 'rgba(255, 255, 255, 0.4)',
                fontSize: '11px',
                letterSpacing: '1px',
                fontFamily: "'Montserrat', sans-serif",
                zIndex: 20,
                fontWeight: '500',
                textShadow: '0 2px 4px rgba(0,0,0,0.5)'
            }}>
                COPYRIGHT &copy; {new Date().getFullYear()} YASH TECHNOLOGIES. ALL RIGHTS RESERVED.
            </div>
        </div>
    );
};

BlankPage.propTypes = {
    content: PropTypes.shape({
        launch_date: PropTypes.any,
        title: PropTypes.string,
        sub_text: PropTypes.string,
        date_display: PropTypes.string
    })
};

export default BlankPage;
