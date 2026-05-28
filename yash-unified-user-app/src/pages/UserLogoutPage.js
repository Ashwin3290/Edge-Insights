import { Spin, Button } from 'antd';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const UserLogoutPage = () => {
  const [isLoggingOut, setIsLoggingOut] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const logoutUser = async () => {
      try {
        // Simulate API call with timeout
        await new Promise(resolve => setTimeout(resolve, 2000));

        setIsLoggingOut(false);

      } catch (error) {
        console.error('Logout failed:', error);
        setIsLoggingOut(false);
      }
    };

    logoutUser();

  }, [navigate]);

  const handleLogin = () => {
    globalThis.location.href = 'https://rrt.genai.yashtech.link';
  };

  const containerStyle = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    backgroundColor: '#f0f2f5',
  };

  const textStyle = {
    marginTop: '16px',
    fontSize: '16px',
    color: '#555',
  };

  const successStyle = {
    fontSize: '20px',
    color: '#52c41a',
    fontWeight: 'bold',
  };

  const buttonStyle = {
    marginTop: '24px',
  };

  return (
    <div style={containerStyle}>
      {isLoggingOut ? (
        <>
          <Spin size="large" />
          <p style={textStyle}>Logging out, please wait...</p>
        </>
      ) : (
        <>
          <p style={successStyle}>Successfully Logged Out</p>
          <Button
            type="primary"
            size="large"
            onClick={handleLogin}
            style={buttonStyle}
          >
            Go to Login
          </Button>
        </>
      )}
    </div>
  );
};

export default UserLogoutPage;
