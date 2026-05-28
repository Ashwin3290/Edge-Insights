import React from 'react';
import PropTypes from 'prop-types';
import { Button } from 'antd';
import { RefreshCcw, AlertTriangle } from 'lucide-react';
import { mascotFace as NiaMascot } from '../utils/brandAssets';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            hasError: false,
            error: null,
            errorInfo: null
        };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('ErrorBoundary caught an error', error, errorInfo);
        this.setState({ errorInfo });
    }

    handleReload = () => {
        // Clear Local Storage
        localStorage.removeItem('persist:root');
        localStorage.removeItem('secondarySidebarOpen');
        localStorage.removeItem('activeSecondaryContent');

        // Clear Cookies
        document.cookie.split(";").forEach((c) => {
            document.cookie = c
                .replace(/^ +/, "")
                .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
        });

        // Clear Caches
        if ('caches' in globalThis) {
            caches.keys().then((names) => {
                names.forEach((name) => {
                    caches.delete(name);
                });
            });
        }

        globalThis.location.reload();
    };



    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen w-full flex flex-col items-center bg-[#F6F6FD] p-6 relative overflow-hidden">
                    {/* Decorative Background Elements */}
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 z-10"></div>
                    <div className="absolute -top-20 -right-20 w-64 h-64 bg-purple-100 rounded-full blur-3xl opacity-50"></div>
                    <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-blue-100 rounded-full blur-3xl opacity-50"></div>

                    <div className="flex-1 flex flex-col items-center justify-center max-w-md w-full text-center relative z-20">
                        {/* Mascot / Icon */}
                        <div className="relative mb-6 group">
                            <div className="absolute inset-0 bg-blue-100 rounded-full animate-pulse opacity-50 blur-lg"></div>
                            <img
                                src={NiaMascot}
                                alt="Nia Mascot"
                                className="w-24 h-24 relative z-10 drop-shadow-md transform transition-transform duration-500 group-hover:scale-105"
                                onError={(e) => {
                                    e.target.style.display = 'none';
                                    e.target.nextElementSibling.style.display = 'flex';
                                }}
                            />
                            {/* Fallback Icon if Image Fails */}
                            <div className="hidden w-24 h-24 rounded-full bg-blue-50 items-center justify-center relative z-10">
                                <AlertTriangle className="w-10 h-10 text-blue-500" />
                            </div>
                        </div>

                        {/* Title & Message */}
                        <h1 className="text-2xl font-bold text-[#26215B] mb-2">
                            Oops! Something went wrong
                        </h1>
                        <p className="text-[#717196] mb-8 leading-relaxed text-sm">
                            We encountered an unexpected issue. <br />
                            Don't worry, you can try reloading the application to get back on track.
                        </p>

                        {/* Action Button */}
                        <Button
                            type="primary"
                            size="middle"
                            icon={<RefreshCcw size={14} />}
                            onClick={this.handleReload}
                            className="bg-gradient-to-r from-[#3E3696] to-[#4f44c3] border-none hover:shadow-lg hover:scale-[1.02] transition-all duration-300 h-9 px-6 rounded-full text-xs font-medium w-auto mb-6 shadow-md"
                        >
                            Reload Application
                        </Button>


                    </div>

                    {/* Footer */}
                    <div className='py-3 text-center w-full'>
                        <div className='text-[10px] sm:text-xs text-[#717196]'>
                            Copyright © {new Date().getFullYear()}. YASH Technologies. All Rights
                            Reserved.
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

ErrorBoundary.propTypes = {
    children: PropTypes.node,
};

export default ErrorBoundary;
