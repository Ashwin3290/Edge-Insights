
import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { formatElapsed } from "../../../../utils/chatUtils";

/**
 * Live Counter Component - shows elapsed time while waiting for response
 */
const LiveCounter = ({ startTime }) => {
    const [elapsed, setElapsed] = useState(0);

    useEffect(() => {
        if (!startTime) return;

        // Update every 100ms for smooth counting
        const interval = setInterval(() => {
            setElapsed(Math.max(0, Date.now() - startTime));
        }, 100);

        return () => clearInterval(interval);
    }, [startTime]);

    return (
        <span className='inline-flex items-center gap-1.5 ml-2 px-2 py-0.5 bg-gradient-to-r from-blue-50 to-purple-50 rounded-full border border-blue-100'>
            <span className='relative flex h-2 w-2'>
                <span className='animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75'></span>
                <span className='relative inline-flex rounded-full h-2 w-2 bg-blue-500'></span>
            </span>
            <span className='text-xs font-medium text-blue-600'>
                {formatElapsed(elapsed)}
            </span>
        </span>
    );
};

LiveCounter.propTypes = {
    startTime: PropTypes.number,
}

export default LiveCounter;
