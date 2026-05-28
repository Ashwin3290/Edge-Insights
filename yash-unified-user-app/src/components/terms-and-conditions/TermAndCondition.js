import React, { useState, useRef } from "react";
import PropTypes from "prop-types";
import { useDispatch } from "react-redux";
import { acceptTerms } from "../../redux/features/chat/chatActions";
import { Spin, message, Modal, Checkbox } from "antd";
import { ChevronDown } from "lucide-react";
import OrganizationSelector from '../common/OrganizationSelector';

function TermAndCondition({ terms, onAccept }) {
  const dispatch = useDispatch();
  const [hasScrolledToEnd, setHasScrolledToEnd] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const contentRef = useRef(null);

  const handleScroll = (e) => {
    const element = e.target;
    const threshold = 10;
    const hasReachedEnd = element.scrollHeight - element.scrollTop - element.clientHeight < threshold;
    if (hasReachedEnd && !hasScrolledToEnd) {
      setHasScrolledToEnd(true);
    }
  };

  const handleScrollToBottom = () => {
    if (contentRef.current) {
      contentRef.current.scrollTo({
        top: contentRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  const handleAccept = () => {
    if (isChecked) {
      if (terms?.version) {
        setAccepting(true);
        dispatch(acceptTerms(terms.version))
          .unwrap()
          .then(() => {
            message.success("Terms accepted successfully!");
            if (onAccept) onAccept();
            globalThis.location.reload();
          })
          .catch((err) => {
            message.error(err || "Failed to accept terms.");
          })
          .finally(() => setAccepting(false));
      } else {
        message.error("Version info missing.");
      }
    } else {
      message.warning("Please check the agreement box to continue.");
    }
  };

  const handleDecline = () => {
    Modal.warning({
      title: "Terms Not Accepted",
      content: "You must accept the terms to continue using this application.",
    });
  };

  return (
    <Modal
      open={true}
      footer={null}
      closable={false}
      centered
      width={640}
      maskClosable={false}
      styles={{
        body: {
          padding: 0,
          maxHeight: '80vh',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        },
        mask: {
          backgroundColor: 'rgba(0, 0, 0, 0.45)'
        }
      }}
      destroyOnHidden
      className="terms-modal"
    >
      {/* Header */}
      <div style={{
        padding: '24px 32px 20px',
        background: 'linear-gradient(to right, #F3F1FF, #FFFFFF)',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{
              fontSize: '20px',
              fontWeight: 600,
              color: '#3E3696',
              margin: 0,
              marginBottom: '4px'
            }}>
              Terms & Conditions
            </h1>
            <p style={{ fontSize: '13px', color: '#717196', margin: 0 }}>
              Please review and accept our terms to continue
            </p>
          </div>
          {terms?.version ? (
            <div className="flex items-center gap-3">
              <span style={{
                fontSize: '11px',
                color: '#5C53C0',
                backgroundColor: '#EAE8FF',
                padding: '4px 10px',
                borderRadius: '6px',
                fontWeight: 500
              }}>
                v{terms.version}
              </span>
              <OrganizationSelector />
            </div>
          ) : (
            <OrganizationSelector />
          )}
        </div>
      </div>

      {/* Divider */}
      <div style={{ height: '1px', backgroundColor: '#DEE4EE', margin: '0 32px', flexShrink: 0 }} />

      {/* Scrollable Content */}
      <div
        ref={contentRef}
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px 32px',
          minHeight: 0,
          scrollbarWidth: 'thin',
          scrollbarColor: '#C0C0C0 transparent'
        }}
      >
        {terms?.markdown ? (
          <div
            className="prose prose-sm max-w-none"
            style={{
              color: '#3C3B69',
              lineHeight: 1.7,
              fontSize: '13px'
            }}
            dangerouslySetInnerHTML={{ __html: terms.markdown }}
          />
        ) : (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '200px',
            gap: '12px'
          }}>
            <Spin size="default" />
            <p style={{ fontSize: '14px', color: '#717196', margin: 0 }}>Loading terms...</p>
          </div>
        )}
      </div>

      {/* Scroll Hint */}
      {terms?.markdown && !hasScrolledToEnd && (
        <button
          type="button"
          onClick={handleScrollToBottom}
          style={{
            display: 'flex',
            justifyContent: 'center',
            padding: '8px 0',
            background: 'linear-gradient(to top, white, white, transparent)',
            marginTop: '-40px',
            position: 'relative',
            zIndex: 10,
            flexShrink: 0,
            width: '100%',
            border: 'none',
            cursor: 'pointer',
            backgroundColor: 'transparent'
          }}
        >
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '11px',
            color: '#717196',
          }}>
            <ChevronDown size={14} style={{ color: '#5C53C0' }} className="animate-bounce" />
            <span>Scroll to read more</span>
          </div>
        </button>
      )}

      {/* Divider */}
      <div style={{ height: '1px', backgroundColor: '#DEE4EE', margin: '0 32px', flexShrink: 0 }} />

      {/* Footer */}
      <div style={{
        padding: '16px 32px 20px',
        backgroundColor: '#FAFBFF',
        flexShrink: 0
      }}>
        {/* Notice */}
        <p style={{
          fontSize: '11px',
          color: '#717196',
          marginBottom: '12px',
          lineHeight: 1.5,
          margin: '0 0 12px 0'
        }}>
          By accepting, you agree to our data collection practices.
        </p>

        {/* Checkbox */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            cursor: hasScrolledToEnd ? 'pointer' : 'not-allowed',
            opacity: hasScrolledToEnd ? 1 : 0.5
          }}>
            <Checkbox
              checked={isChecked}
              onChange={e => setIsChecked(e.target.checked)}
              disabled={!hasScrolledToEnd}
              className="terms-checkbox"
            />
            <span style={{
              fontSize: '12px',
              color: hasScrolledToEnd ? '#26215B' : '#9A99AF',
              lineHeight: 1.4
            }}>
              I have read and agree to the Terms and Conditions
            </span>
          </label>
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            onClick={handleDecline}
            style={{
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 500,
              color: '#717196',
              backgroundColor: 'transparent',
              border: '1px solid #DEE4EE',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Decline
          </button>
          <button
            onClick={handleAccept}
            disabled={!isChecked || !terms?.markdown || accepting}
            style={{
              padding: '6px 18px',
              fontSize: '12px',
              fontWeight: 500,
              color: isChecked && terms?.markdown && !accepting ? '#FFFFFF' : '#9A99AF',
              backgroundColor: isChecked && terms?.markdown && !accepting ? '#5C53C0' : '#DDD8FF',
              border: 'none',
              borderRadius: '6px',
              cursor: isChecked && terms?.markdown && !accepting ? 'pointer' : 'not-allowed'
            }}
          >
            {accepting ? 'Accepting...' : 'Accept & Continue'}
          </button>
        </div>
      </div>

      <style>{`
        .terms-modal .ant-modal-content {
          padding: 0 !important;
          border-radius: 12px !important;
          overflow: hidden !important;
        }
        .terms-checkbox .ant-checkbox-checked .ant-checkbox-inner {
          background-color: #5C53C0 !important;
          border-color: #5C53C0 !important;
        }
        .terms-checkbox .ant-checkbox-inner {
          border-radius: 4px;
          border-color: #DDD8FF;
        }
        .terms-checkbox:hover .ant-checkbox-inner {
          border-color: #5C53C0 !important;
        }
      `}</style>
    </Modal>
  );
}

TermAndCondition.propTypes = {
  terms: PropTypes.shape({
    version: PropTypes.any,
    markdown: PropTypes.string,
  }),
  onAccept: PropTypes.func,
};

export default TermAndCondition;