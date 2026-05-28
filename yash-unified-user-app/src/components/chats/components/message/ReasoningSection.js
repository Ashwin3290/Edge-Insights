
import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Sparkles, ChevronRight } from 'lucide-react';

/**
 * Component to display LLM reasoning/thoughts above bot message
 */
const ReasoningSection = ({ reasonings = [] }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    if (!reasonings || reasonings.length === 0) return null;

    return (
        <div className="mb-2 w-full max-w-[100%]">
            {/* Collapsible Header */}
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg hover:from-purple-100 hover:to-indigo-100 transition-all duration-200 group w-full"
            >
                <div className="flex items-center gap-2 flex-1">
                    <div className="relative">
                        <Sparkles size={14} className="text-purple-500" />
                        <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-purple-400 rounded-full animate-pulse" />
                    </div>
                    <span className="text-xs font-medium text-purple-700">
                        Thinking Process
                    </span>
                    <span className="text-[10px] text-purple-500 bg-purple-100 px-1.5 py-0.5 rounded-full">
                        {reasonings.length} step{reasonings.length > 1 ? 's' : ''}
                    </span>
                </div>
                <ChevronRight
                    size={14}
                    className={`text-purple-500 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
                />
            </button>

            {/* Expandable Content */}
            {isExpanded && (
                <div className="mt-2 space-y-2 pl-2 border-l-2 border-purple-200 ml-2">
                    {reasonings.map((reasoning, idx) => (
                        <div
                            key={reasoning.id || idx}
                            className="bg-gradient-to-r from-purple-50/50 to-transparent p-2.5 rounded-r-lg"
                        >
                            <div className="flex items-start gap-2">
                                <div className="w-5 h-5 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <span className="text-[10px] font-semibold text-purple-600">{idx + 1}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-[10px] font-medium text-purple-600 bg-purple-100 px-1.5 py-0.5 rounded">
                                            {reasoning.server_name?.replaceAll('_', ' ') || 'NIA'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-700 leading-relaxed">
                                        {reasoning.reasoning}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

ReasoningSection.propTypes = {
    reasonings: PropTypes.array,
}

export default ReasoningSection;
