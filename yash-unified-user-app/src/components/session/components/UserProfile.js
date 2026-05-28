import React, { useState } from "react";
import { LogOut, ChevronDown } from "lucide-react";
import { Button, Dropdown, Modal } from "antd";
import keycloak from "../../../utils/keycloak";
import Profile from "./Profile";
import Feedback from "./Feedback";

const LogoutModal = () => {
  const [isModalVisible, setIsModalVisible] = useState(false);

  const showModal = () => setIsModalVisible(true);
  const handleCancel = () => setIsModalVisible(false);

  const handleConfirmLogout = () => {
    keycloak.logout({ redirectUri: globalThis.location.origin });
    setIsModalVisible(false);
  };

  return (
    <>
      <Button
        type="text"
        onClick={showModal}
        className="w-full text-left flex items-center justify-start"
        style={{
          color: '#3E3696',
          padding: '8px 12px',
          textAlign: 'left',
          justifyContent: 'flex-start'
        }}
      >
        <LogOut className="w-4 h-4 mr-2" style={{ color: '#3E3696' }} />
        Logout
      </Button>

      <Modal
        title="Confirm Logout"
        open={isModalVisible}
        onCancel={handleCancel}
        footer={[
          <Button key="cancel" onClick={handleCancel}>
            Cancel
          </Button>,
          <Button key="logout" type="primary" danger onClick={handleConfirmLogout}>
            Logout
          </Button>,
        ]}
      >
        <p>Are you sure you want to logout?</p>
      </Modal>
    </>
  );
};

export default function UserProfile() {
  const getInitials = () => {
    const fullName = localStorage.getItem("user_name");
    if (!fullName) return "U";

    const names = fullName.trim().split(/\s+/);
    return names.length > 1
      ? names[0][0] + names[1][0]
      : names[0][0];
  };

  const menuItems = [
    { key: "profile", label: <Profile /> },
    { type: "divider" },
    { key: "feedback", label: <Feedback /> },
    { type: "divider" },
    { key: "logout", label: <LogoutModal /> },
  ];

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1">
          <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-white text-sm font-bold">
            {getInitials()}
          </div>
          <span className="text-white text-sm truncate">
            {localStorage.getItem("user_name") || "User"}
          </span>
        </div>

        <Dropdown
          menu={{ items: menuItems }}
          placement="topLeft"
          trigger={["click"]}
          overlayStyle={{
            textAlign: 'left',
            padding: 0
          }}
          rootClassName="user-profile-dropdown"
        >
          <button className="text-white hover:text-gray-200">
            <ChevronDown className="w-4 h-4" />
          </button>
        </Dropdown>
      </div>
      <style>{`
        .user-profile-dropdown .ant-dropdown-menu {
          text-align: left !important;
        }
        .user-profile-dropdown .ant-dropdown-menu-item {
          text-align: left !important;
          justify-content: flex-start !important;
          display: flex !important;
          align-items: center !important;
        }
        .user-profile-dropdown .ant-dropdown-menu-item > * {
          justify-content: flex-start !important;
          text-align: left !important;
        }
      `}</style>
    </>
  );
}
