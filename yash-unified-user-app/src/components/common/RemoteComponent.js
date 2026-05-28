/* global __webpack_init_sharing__, __webpack_share_scopes__ */
import React, { Suspense, useEffect } from 'react';
import PropTypes from 'prop-types';
import { mascotFaceUrl } from '../../utils/brandAssets';

/**
 * Cache for scripts and modules to heavily prevent unmount/remount flickering
 */
const dynamicScriptCache = {};
const componentCache = {};

/**
 * Dynamically loads a remote module via Webpack Module Federation
 */
const loadComponent = (scope, module) => {
    return async () => {
        const cacheKey = `${scope}-${module}`;
        if (componentCache[cacheKey]) {
            return componentCache[cacheKey];
        }

        try {
            // @ts-ignore
            await __webpack_init_sharing__("default");
        } catch (e) { console.error(e); }

        const container = globalThis[scope];
        if (!container) {
            throw new Error(`Remote container "${scope}" not found`);
        }

        try {
            // @ts-ignore
            await container.init(__webpack_share_scopes__.default);
        } catch (e) { console.error(e); }

        const factory = await globalThis[scope].get(module);
        const Module = factory();
        
        componentCache[cacheKey] = Module;
        return Module;
    };
};

const useDynamicScript = (url) => {
    const [ready, setReady] = React.useState(!!dynamicScriptCache[url]);
    const [error, setError] = React.useState(false);

    useEffect(() => {
        if (!url || dynamicScriptCache[url]) {
            return;
        }

        const existingScript = document.querySelector(`script[src="${url}"]`);
        if (existingScript) {
            // Assume it's handled or polling
            dynamicScriptCache[url] = true;
            setReady(true);
            return;
        }

        const script = document.createElement("script");
        script.src = url;
        script.type = "text/javascript";
        script.async = true;

        setReady(false);
        setError(false);

        script.onload = () => {
            dynamicScriptCache[url] = true;
            setReady(true);
        };

        script.onerror = () => {
            setError(true);
        };

        document.head.appendChild(script);

        return () => {
        };
    }, [url]);

    return { ready, error };
};

const NiaMascot_face = globalThis.location.origin + mascotFaceUrl;

const RemoteComponent = ({ url, scope = 'remoteApp', module = './App', fallback, ...props }) => {
    const { ready, error } = useDynamicScript(url);
    const Component = React.useMemo(() => React.lazy(loadComponent(scope, module)), [scope, module]);

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-full bg-white p-8 text-center">
                <img src={NiaMascot_face} alt="NIA Mascot" className="h-32 w-32 mb-6 opacity-80" />
                <h3 className="text-xl font-semibold text-gray-800 mb-2">Unsupported Micro-frontend</h3>
                <p className="text-gray-500 max-w-md">
                    The website added is not supported as a microfrontend.
                    Please ensure it is a valid Module Federation remote.
                </p>
                <div className="mt-6 px-4 py-2 bg-red-50 text-red-600 rounded-full text-sm font-medium border border-red-100">
                    Connection Failed: {url && new URL(url).hostname}
                </div>
            </div>
        );
    }

    if (!ready) {
        return (
            <div className="flex flex-col items-center justify-center h-full bg-white gap-3">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                <p className="text-gray-600">Loading remote application...</p>
            </div>
        );
    }

    return (
        <Suspense fallback={fallback || (
            <div className="flex flex-col items-center justify-center h-full bg-white gap-3">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                <p className="text-gray-600">Loading component...</p>
            </div>
        )}>
            <Component {...props} />
        </Suspense>
    );
};

RemoteComponent.propTypes = {
    url: PropTypes.string,
    scope: PropTypes.string,
    module: PropTypes.string,
    fallback: PropTypes.node,
};

export default RemoteComponent;
