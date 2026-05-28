import React, { useEffect, useState } from "react";
import PropTypes from 'prop-types';
import { Button, Tooltip } from "antd";
import { SwapOutlined } from "@ant-design/icons";
import { jwtDecode } from "jwt-decode";

const OrganizationSelector = ({ style, ...props }) => {
    const [hasMultipleOrgs, setHasMultipleOrgs] = useState(false);

    useEffect(() => {
        const token = localStorage.getItem("keycloakToken") || localStorage.getItem("accessToken");
        if (token) {
            try {
                const decoded = jwtDecode(token);
                const metadata = decoded["custom-metadata"] || [];
                if (metadata.length > 1) {
                    setHasMultipleOrgs(true);
                }
            } catch (error) {
                console.error("OrganizationSelector: Failed to decode token", error);
            }
        }
    }, []);

    const handleSwitch = () => {
        // Clear organization related data
        localStorage.removeItem("organization_id");
        localStorage.removeItem("user_roles");
        localStorage.removeItem("user_id");
        localStorage.removeItem("organization_type");
        localStorage.removeItem("organization_name");

        // Reload to trigger the OrganizationSelectionPage
        globalThis.location.reload();
    };

    if (!hasMultipleOrgs) return null;

    return (
        <Tooltip title="Switch Organization">
            <Button
                icon={<SwapOutlined />}
                onClick={handleSwitch}
                className="organization-switch-btn"
                style={{
                    fontWeight: 500,
                    borderRadius: '8px',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
                    ...style
                }}
                {...props}
            >
                {props.children || "Switch Org"}
            </Button>
        </Tooltip>
    );
};

OrganizationSelector.propTypes = {
    style: PropTypes.object,
    children: PropTypes.node,
};

export default OrganizationSelector;
