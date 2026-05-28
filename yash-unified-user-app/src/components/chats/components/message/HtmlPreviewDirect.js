
import React, { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { FileIcon } from 'lucide-react';

/**
 * Component for direct HTML preview without collapse
 */
function loadScript(old, container) {
    return new Promise(resolve => {
        const s = document.createElement('script');
        Array.from(old.attributes).forEach(a => s.setAttribute(a.name, a.value));
        if (old.src) {
            s.onload = resolve;
            s.onerror = resolve;
        } else {
            s.textContent = old.textContent;
        }
        container.appendChild(s);
        if (!old.src) resolve();
    });
}

function runScripts(scripts, container) {
    return scripts.reduce((chain, old) => chain.then(() => loadScript(old, container)), Promise.resolve());
}

function applyPlotlyLayout(plots, container) {
    plots.forEach(div => {
        const traces = div.data || [];
        const isPie = traces.some(t => t.type === 'pie' || t.type === 'sunburst' || t.type === 'donut');
        const traceCount = traces.length;
        const legendRows = Math.ceil(traceCount / 3);
        const xAxisGap = 20;
        const bottomMargin = xAxisGap + legendRows * 28 + 16;
        const legendY = -(xAxisGap / 100 + legendRows * 0.07);
        const svg = div.querySelector('.main-svg');
        if (svg) {
            const svgH = Number.parseFloat(svg.getAttribute('height'));
            if (svgH > 0) { div.style.height = svgH + 'px'; }
        }
        globalThis.Plotly.relayout(div, {
            autosize: true,
            width: container.offsetWidth,
            legend: { orientation: 'h', xanchor: 'center', x: 0.5, yanchor: 'top', y: legendY, tracegroupgap: 10 },
            margin: { t: 60, b: bottomMargin, l: 60, r: 30 },
        });
        if (isPie) {
            globalThis.Plotly.restyle(div, { textposition: 'inside', textinfo: 'percent' });
        }
    });
}

function applyAfterScripts(container, fileUrl, setHtmlPreviewLoading) {
    const plots = container.querySelectorAll('.js-plotly-plot');
    if (globalThis.Plotly && plots.length > 0) {
        applyPlotlyLayout(plots, container);
        observeContainerResize(plots, container);
    }
    setHtmlPreviewLoading(prev => ({ ...prev, [fileUrl]: false }));
}

function observeContainerResize(plots, container) {
    const ro = new ResizeObserver(() => {
        plots.forEach(div => {
            if (div.offsetParent !== null) {
                globalThis.Plotly.Plots.resize(div);
            }
        });
    });
    ro.observe(container);
}

const HtmlPreviewDirect = ({
    fileUrl,
    htmlPresignedUrls,
    setHtmlPresignedUrls,
    htmlPreviewLoading,
    setHtmlPreviewLoading,
    getPresignedUrl
}) => {
    const fetchAttemptedRef = useRef(false);

    // Auto-fetch presigned URL on mount
    useEffect(() => {
        if (!fileUrl || fetchAttemptedRef.current) return;

        const fetchContent = async () => {
            fetchAttemptedRef.current = true;
            setHtmlPreviewLoading(prev => ({ ...prev, [fileUrl]: true }));
            try {
                const url = await getPresignedUrl(fileUrl);
                if (url) {
                    setHtmlPresignedUrls(prev => ({ ...prev, [fileUrl]: url }));
                } else {
                    setHtmlPreviewLoading(prev => ({ ...prev, [fileUrl]: false }));
                }
            } catch (error) {
                console.error('Error generating presigned URL:', error);
                setHtmlPreviewLoading(prev => ({ ...prev, [fileUrl]: false }));
            }
        };

        fetchContent();
    }, [fileUrl, setHtmlPresignedUrls, setHtmlPreviewLoading, getPresignedUrl]);

    const isLoading = htmlPreviewLoading[fileUrl];
    const hasUrl = !!htmlPresignedUrls[fileUrl];

    // Fetch HTML text once the presigned URL is ready
    const [htmlContent, setHtmlContent] = useState(null);
    const htmlFetchedRef = useRef(false);

    useEffect(() => {
        const url = htmlPresignedUrls[fileUrl];
        if (!url || htmlFetchedRef.current) return;
        htmlFetchedRef.current = true;
        fetch(url)
            .then(r => r.text())
            .then(html => setHtmlContent(html))
            .catch(err => {
                console.error('Error fetching HTML content:', err);
                setHtmlPreviewLoading(prev => ({ ...prev, [fileUrl]: false }));
            });
    }, [htmlPresignedUrls, fileUrl, setHtmlPreviewLoading]);

    // Container ref — HTML injected here, scripts re-executed
    const containerRef = useRef(null);

    useEffect(() => {
        if (!htmlContent || !containerRef.current) return;
        const container = containerRef.current;

        const parsed = new DOMParser().parseFromString(htmlContent, 'text/html');

        // Inject <style> / <link> from <head>
        parsed.querySelectorAll('style, link[rel="stylesheet"]').forEach(el => {
            container.appendChild(el.cloneNode(true));
        });

        // Modebar: keep only the camera (screenshot) button, place it bottom-left
        const modebarStyle = document.createElement('style');
        modebarStyle.textContent = `
            .js-plotly-plot .plotly .modebar-container {
                top: auto !important;
                bottom: 4px !important;
                left: 4px !important;
                right: auto !important;
            }
            .js-plotly-plot .plotly .modebar {
                display: flex !important;
                flex-direction: row !important;
            }
            .js-plotly-plot .plotly .modebar-btn:not([data-title="Download plot as a png"]) {
                display: none !important;
            }
        `;
        container.appendChild(modebarStyle);

        // Inject body content
        container.insertAdjacentHTML('beforeend', parsed.body.innerHTML);

        // Collect all scripts (head first, then body) and run sequentially
        const allScripts = [
            ...Array.from(parsed.head.querySelectorAll('script')),
            ...Array.from(parsed.body.querySelectorAll('script')),
        ];

        runScripts(allScripts, container).then(() => {
            setTimeout(() => applyAfterScripts(container, fileUrl, setHtmlPreviewLoading), 300);
        });
    }, [htmlContent, fileUrl, setHtmlPreviewLoading]);

    return (
        <div className='mt-2 w-full'>

            {isLoading && (
                <div
                    className="bg-[#F9F8FF] border border-[#EBE5F7] rounded-lg w-full flex flex-col items-center justify-center transition-opacity duration-500 overflow-hidden"
                    style={{ height: '300px' }}
                >
                    <div className="w-full h-full relative">
                        <div
                            className="absolute inset-0 opacity-40 animate-[slide-background_2s_linear_infinite]"
                            style={{
                                backgroundImage: 'repeating-linear-gradient(45deg, #F9F8FF, #F9F8FF 10px, #EBE5F7 10px, #EBE5F7 20px)',
                                backgroundSize: '200% 200%'
                            }}
                        />
                        <style>{`
                            @keyframes slide-background {
                                0%   { background-position: 0% 0%; }
                                100% { background-position: 50% 50%; }
                            }
                        `}</style>
                        <div className="absolute inset-0 flex items-center justify-center flex-col gap-6 text-[#3E3696]">
                            <div className="relative">
                                <div className="relative z-10 p-4 bg-white/90 backdrop-blur-sm rounded-full shadow-sm ring-1 ring-[#EBE5F7]">
                                    <FileIcon size={32} className="text-[#3E3696]" />
                                </div>
                                <div className="absolute -inset-1 border-2 border-[#3E3696]/10 border-t-[#3E3696] rounded-full animate-spin" />
                            </div>
                            <span className="text-sm font-medium animate-pulse text-[#3E3696]/80">Loading preview...</span>
                        </div>
                    </div>
                </div>
            )}

            {hasUrl ? (
                <div
                    className={`border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm w-full transition-all duration-700 ease-[cubic-bezier(0.25,0.8,0.25,1)] ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                    style={{ height: 'fit-content' }}
                >
                    <div
                        ref={containerRef}
                        style={{
                            width: '100%',
                            height: 'fit-content',
                            boxSizing: 'border-box',
                            padding: '8px',
                        }}
                    />
                </div>
            ) : (
                !isLoading && (
                    <div className='p-3 bg-red-50 border border-red-200 rounded-lg w-full animate-fadeIn'>
                        <span className='text-sm text-red-600'>Failed to load HTML preview</span>
                    </div>
                )
            )}
        </div>
    );
};

HtmlPreviewDirect.propTypes = {
    fileUrl: PropTypes.string,
    htmlPresignedUrls: PropTypes.object,
    setHtmlPresignedUrls: PropTypes.func,
    htmlPreviewLoading: PropTypes.object,
    setHtmlPreviewLoading: PropTypes.func,
    getPresignedUrl: PropTypes.func,
}

export default HtmlPreviewDirect;
