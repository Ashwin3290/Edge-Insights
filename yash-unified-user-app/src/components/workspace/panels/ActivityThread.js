import React, { useEffect, useState, useRef, useLayoutEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Button, message, Spin, Tooltip, Modal, Input, Select } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { Clock, Download, CheckCircle, Loader2, FileChartColumn, FileText, ExternalLink, ChevronDown } from 'lucide-react';
import PropTypes from 'prop-types';
import { fetchActivityThread, embedDocumentByAttachments } from '../../../redux/features/workspace/workspaceActions';
import { postService } from '../../../Services';
import { URL } from '../../../utils/constants';
import MarkdownRenderer from '../../chats/components/utility/MarkdownRenderer';

const getPresignedUrl = async (key) => {
  if (!key || typeof key !== "string") return null;
  try {
    const response = await postService(`${URL}/generate-s3-presigned-urls`, {
      action: "view",
      documents: [{ key }],
    });
    return response.data?.data?.documents?.[0]?.url || null;
  } catch (err) { console.warn('Failed to get presigned view URL:', err); return null; }
};

const getPresignedDownloadUrl = async (key) => {
  if (!key || typeof key !== "string") return null;
  try {
    const response = await postService(`${URL}/generate-s3-presigned-urls`, {
      action: "download",
      documents: [{ key }],
    });
    return response.data?.data?.documents?.[0]?.url || null;
  } catch (err) { console.warn('Failed to get presigned download URL:', err); return null; }
};

const truncateMiddle = (str, maxLen = 22) => {
  if (!str || str.length <= maxLen) return str;
  const keep = Math.floor((maxLen - 3) / 2);
  return `${str.slice(0, keep)}...${str.slice(str.length - keep)}`;
};

function useDocumentLoader(onAddDocumentReference) {
  const [downloadingDocId, setDownloadingDocId] = useState(null);
  const [referencingDocId, setReferencingDocId] = useState(null);

  const handleViewDocument = async (fileKey, docId) => {
    const url = await getPresignedUrl(fileKey);
    if (url) {
      globalThis.open(url, '_blank');
    } else {
      message.error('Unable to generate view link for this document.');
    }
  };

  const handleDownloadDocument = async (fileKey, docUniqueId, fileName) => {
    setDownloadingDocId(docUniqueId);
    const url = await getPresignedDownloadUrl(fileKey);
    setDownloadingDocId(null);
    if (url) {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName || 'download';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } else {
      alert('Unable to generate download link for this document.');
    }
  };

  const handleReferenceDocument = async (activity) => {
    let docId = activity.entity?.id || activity.id;
    setReferencingDocId(docId);

    if (onAddDocumentReference && typeof onAddDocumentReference === 'function') {
      try {
        const wasAdded = onAddDocumentReference(activity);
        if (wasAdded) {
          message.success(`${activity.entity?.file_name || activity.details?.file_name} added to chat context`);
        }
      } catch (error) {
        console.error(error);
        message.error('Failed to add document reference');
      }
    }
    setReferencingDocId(null);
  };

  return { downloadingDocId, referencingDocId, handleDownloadDocument, handleReferenceDocument, handleViewDocument };
}

const DocumentModal = ({
  visible,
  loading,
  doc,
  summary,
  url,
  onClose,
  onOpenInNewTab
}) => {
  const isPdf = doc?.file_type?.toLowerCase().includes('pdf');
  const isText = doc?.file_type?.includes('text');

  let docContent = null;
  if (loading) {
    docContent = <div style={{ textAlign: 'center' }}>Loading...</div>;
  } else if (url) {
    const iframeStyle = isText
      ? { width: '100%', height: '50vh', border: 0, background: "#fff" }
      : { width: '100%', height: '50vh', border: 0 };
    if (isPdf || isText) {
      docContent = <iframe title={doc.file_name} src={url} style={iframeStyle} />;
    } else {
      docContent = <div><a href={url} target="_blank" rel="noopener noreferrer">Click to view or download.</a></div>;
    }
  } else if (!summary) {
    docContent = <div>No document to display.</div>;
  }

  return (
    <Modal
      title={
        <div className="flex items-center justify-between w-full">
          <span className="text-lg font-semibold text-[#3E3696]">{doc ? doc.file_name : 'Summary'}</span>
        </div>
      }
      open={visible}
      onCancel={onClose}
      footer={
        <div className="flex justify-end items-center gap-3 pt-2">
          {url && (
            <Button
              key="open"
              onClick={() => onOpenInNewTab(url)}
              className="p-3 rounded-2xl border-2 border-[#5C53C0] text-[#5C53C0] transition-all duration-200 text-sm font-medium"
            >
              Open in new tab
            </Button>
          )}
          <Button
            key="close"
            onClick={onClose}
            className="p-3 bg-[#5C53C0] border-2 border-[#5C53C0] rounded-2xl text-sm text-white hover:!text-[#5C53C0] hover:!border-[#5C53C0] hover:!bg-white transition-all duration-200 font-medium min-w-[80px]"
          >
            Close
          </Button>
        </div>
      }
      width={700}
      destroyPopupOnHide
      centered
      className="activity-doc-modal"
    >
      <div
        className="summary-modal-scroll"
        style={{ maxHeight: '70vh', overflowY: 'auto', overflowX: 'hidden', padding: '16px' }}
      >
        {summary && (
          <div className="mb-4 p-3 bg-[#f7f5fe] rounded text-[#4f46ba] border border-[#e7e5fa]">
            <div className="font-medium text-[#3C3B69] mb-2">Summary:</div>
            <div className="whitespace-pre-line text-[13px]"><MarkdownRenderer text={summary} /></div>
          </div>
        )}
        {docContent}
      </div>
      <style>{`
        .activity-doc-modal .ant-modal-body {
          padding: 0;
          overflow: hidden;
        }
        .summary-modal-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .summary-modal-scroll::-webkit-scrollbar-track {
          background: #f1f1f1;
          border-radius: 4px;
        }
        .summary-modal-scroll::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 4px;
        }
        .summary-modal-scroll::-webkit-scrollbar-thumb:hover {
          background: #b8bcc4;
        }
      `}</style>
    </Modal>
  );
};

DocumentModal.propTypes = {
  visible: PropTypes.bool.isRequired,
  loading: PropTypes.bool.isRequired,
  doc: PropTypes.shape({
    file_name: PropTypes.string,
    file_type: PropTypes.string,
  }),
  summary: PropTypes.string,
  url: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onOpenInNewTab: PropTypes.func.isRequired
};


const DocumentItem = ({
  doc,
  activityId,
  embeddingInfo,
  onRetryEmbedding,
  onOpenDoc,
  onDownloadDoc,
  onReferenceDoc,
  isDownloading,
  isReferencing,
  shouldFade
}) => {
  const compoundId = `${activityId}_${doc.id}`;
  const isDocDeleted = doc.is_deleted;
  const isEmbedded = doc.embedding_completed === true || embeddingInfo?.status === 'completed' || embeddingInfo?.progress === 100;
  const isProcessing = embeddingInfo?.status === 'processing' || (embeddingInfo?.progress > 0 && embeddingInfo?.progress < 100);

  let embeddingControl;
  if (isEmbedded) {
    embeddingControl = (
      <Tooltip title="Reference the Document" placement="right">
        <button
          type="button"
          className={`flex items-center gap-1 px-2 py-1 rounded-md transition-colors border-0 bg-transparent ${isReferencing ? 'opacity-60 cursor-not-allowed' : 'hover:bg-gray-50 hover:text-[#5C53C0] text-gray-600'}`}
          onClick={() => !isReferencing && onReferenceDoc(doc)}
        >
          <svg width="15" height="18" viewBox="0 0 20 21" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M2 2V8.025V8V18V2ZM5 12H7C7.28333 12 7.52083 11.9042 7.7125 11.7125C7.90417 11.5208 8 11.2833 8 11C8 10.7167 7.90417 10.4792 7.7125 10.2875C7.52083 10.0958 7.28333 10 7 10H5C4.71667 10 4.47917 10.0958 4.2875 10.2875C4.09583 10.4792 4 10.7167 4 11C4 11.2833 4.09583 11.5208 4.2875 11.7125C4.47917 11.9042 4.71667 12 5 12ZM5 16H6C6.28333 16 6.52083 15.9042 6.7125 15.7125C6.90417 15.5208 7 15.2833 7 15C7 14.7167 6.90417 14.4792 6.7125 14.2875C6.52083 14.0958 6.28333 14 6 14H5C4.71667 14 4.47917 14.0958 4.2875 14.2875C4.09583 14.4792 4 14.7167 4 15C4 15.2833 4.09583 15.5208 4.2875 15.7125C4.47917 15.9042 4.71667 16 5 16ZM2 20C1.45 20 0.979167 19.8042 0.5875 19.4125C0.195833 19.0208 0 18.55 0 18V2C0 1.45 0.195833 0.979167 0.5875 0.5875C0.979167 0.195833 1.45 0 2 0H9.175C9.44167 0 9.69583 0.05 9.9375 0.15C10.1792 0.25 10.3917 0.391667 10.575 0.575L15.425 5.425C15.6083 5.60833 15.75 5.82083 15.85 6.0625C15.95 6.30417 16 6.55833 16 6.825V7.525C16 7.80833 15.9042 8.04167 15.7125 8.225C15.5208 8.40833 15.2833 8.5 15 8.5C14.7167 8.5 14.4792 8.40417 14.2875 8.2125C14.0958 8.02083 14 7.78333 14 7.5V7H10C9.71667 7 9.47917 6.90417 9.2875 6.7125C9.09583 6.52083 9 6.28333 9 6V2H2V18H7.5C7.78333 18 8.02083 18.0958 8.2125 18.2875C8.40417 18.4792 8.5 18.7167 8.5 19C8.5 19.2833 8.40417 19.5208 8.2125 19.7125C8.02083 19.9042 7.78333 20 7.5 20H2ZM13.5 17C14.2 17 14.7917 16.7583 15.275 16.275C15.7583 15.7917 16 15.2 16 14.5C16 13.8 15.7583 13.2083 15.275 12.725C14.7917 12.2417 14.2 12 13.5 12C12.8 12 12.2083 12.2417 11.725 12.725C11.2417 13.2083 11 13.8 11 14.5C11 15.2 11.2417 15.7917 11.725 16.275C12.2083 16.7583 12.8 17 13.5 17ZM19.3 20.3C19.1167 20.4833 18.8833 20.575 18.6 20.575C18.3167 20.575 18.0833 20.4833 17.9 20.3L15.9 18.3C15.55 18.5333 15.1708 18.7083 14.7625 18.825C14.3542 18.9417 13.9333 19 13.5 19C12.25 19 11.1875 18.5625 10.3125 17.6875C9.4375 16.8125 9 15.75 9 14.5C9 13.25 9.4375 12.1875 10.3125 11.3125C11.1875 10.4375 12.25 10 13.5 10C14.75 10 15.8125 10.4375 16.6875 11.3125C17.5625 12.1875 18 13.25 18 14.5C18 14.9333 17.9417 15.3542 17.825 15.7625C17.7083 16.1708 17.5333 16.55 17.3 16.9L19.3 18.9C19.4833 19.0833 19.575 19.3167 19.575 19.6C19.575 19.8833 19.4833 20.1167 19.3 20.3Z" fill="#3C3394" />
          </svg>
        </button>
      </Tooltip>
    );
  } else if (isProcessing) {
    embeddingControl = (
      <div className="flex items-center gap-1.5 px-2 py-1 text-[#3C3394]">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span className="text-[9px] font-medium animate-pulse">
          Processing{embeddingInfo?.progress ? ` ${Math.round(embeddingInfo.progress)}%` : '...'}
        </span>
      </div>
    );
  } else {
    embeddingControl = (
      <Tooltip title="Process this document" placement="right">
        <button
          type="button"
          className="flex items-center gap-1 px-2 py-1 rounded-md transition-colors hover:bg-gray-50 hover:text-[#5C53C0] text-gray-600 border-0 bg-transparent"
          onClick={onRetryEmbedding}
        >
          <svg width="15" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M9 16C10.9333 16 12.5833 15.3208 13.95 13.9625C15.3167 12.6042 16 10.95 16 9C16 7.06667 15.3167 5.41667 13.95 4.05C12.5833 2.68333 10.9333 2 9 2C7.05 2 5.39583 2.68333 4.0375 4.05C2.67917 5.41667 2 7.06667 2 9C2 10.95 2.67917 12.6042 4.0375 13.9625C5.39583 15.3208 7.05 16 9 16ZM9 13C7.8 13 6.6875 12.6792 5.6625 12.0375C4.6375 11.3958 3.83333 10.5417 3.25 9.475C3.16667 9.325 3.125 9.16667 3.125 9C3.125 8.83333 3.16667 8.675 3.25 8.525C3.83333 7.45833 4.6375 6.60417 5.6625 5.9625C6.6875 5.32083 7.8 5 9 5C10.2 5 11.3083 5.325 12.325 5.975C13.3417 6.625 14.1417 7.475 14.725 8.525C14.8083 8.675 14.85 8.83333 14.85 9C14.85 9.16667 14.8083 9.325 14.725 9.475C14.1417 10.5417 13.3417 11.3958 12.325 12.0375C11.3083 12.6792 10.2 13 9 13ZM9 11.5C9.91667 11.5 10.7583 11.2792 11.525 10.8375C12.2917 10.3958 12.8917 9.78333 13.325 9C12.8917 8.23333 12.2917 7.625 11.525 7.175C10.7583 6.725 9.91667 6.5 9 6.5C8.06667 6.5 7.21667 6.725 6.45 7.175C5.68333 7.625 5.08333 8.23333 4.65 9C5.08333 9.78333 5.68333 10.3958 6.45 10.8375C7.21667 11.2792 8.06667 11.5 9 11.5ZM9 10.5C9.41667 10.5 9.77083 10.3583 10.0625 10.075C10.3542 9.79167 10.5 9.43333 10.5 9C10.5 8.58333 10.3542 8.22917 10.0625 7.9375C9.77083 7.64583 9.41667 7.5 9 7.5C8.56667 7.5 8.20833 7.64583 7.925 7.9375C7.64167 8.22917 7.5 8.58333 7.5 9C7.5 9.43333 7.64167 9.79167 7.925 10.075C8.20833 10.3583 8.56667 10.5 9 10.5ZM9 18C7.75 18 6.57917 17.7625 5.4875 17.2875C4.39583 16.8125 3.44583 16.1708 2.6375 15.3625C1.82917 14.5542 1.1875 13.6042 0.7125 12.5125C0.2375 11.4208 0 10.25 0 9C0 7.76667 0.2375 6.60417 0.7125 5.5125C1.1875 4.42083 1.82917 3.46667 2.6375 2.65C3.44583 1.83333 4.39583 1.1875 5.4875 0.7125C6.57917 0.2375 7.75 0 9 0C10.2333 0 11.3958 0.2375 12.4875 0.7125C13.5792 1.1875 14.5333 1.83333 15.35 2.65C16.1667 3.46667 16.8125 4.42083 17.2875 5.5125C17.7625 6.60417 18 7.76667 18 9C18 10.0667 17.825 11.075 17.475 12.025C17.125 12.975 16.6417 13.8417 16.025 14.625L19.3 17.9C19.5 18.1 19.5958 18.3333 19.5875 18.6C19.5792 18.8667 19.475 19.1 19.275 19.3C19.075 19.4833 18.8417 19.575 18.575 19.575C18.3083 19.575 18.075 19.4833 17.875 19.3L14.6 16.05C13.8167 16.6667 12.95 17.1458 12 17.4875C11.05 17.8292 10.05 18 9 18Z" fill="#3C3394" />
          </svg>
        </button>
      </Tooltip>
    );
  }

  return (
    <div className={`mb-1 pb-1 border-b border-gray-100 last:border-b-0 last:mb-0 last:pb-0 ${isDocDeleted ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
      <div className="flex items-center gap-2 text-[10px] text-gray-700 mb-1 max-w-[180px] font-medium" title={doc.file_name}>
        <svg width="15" height="18" viewBox="0 0 20 13" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6.25 12.5C4.51667 12.5 3.04167 11.8917 1.825 10.675C0.608333 9.45833 0 7.98333 0 6.25C0 4.51667 0.608333 3.04167 1.825 1.825C3.04167 0.608333 4.51667 0 6.25 0H15.5C16.75 0 17.8125 0.4375 18.6875 1.3125C19.5625 2.1875 20 3.25 20 4.5C20 5.75 19.5625 6.8125 18.6875 7.6875C17.8125 8.5625 16.75 9 15.5 9H6.75C5.98333 9 5.33333 8.73333 4.8 8.2C4.26667 7.66667 4 7.01667 4 6.25C4 5.48333 4.26667 4.83333 4.8 4.3C5.33333 3.76667 5.98333 3.5 6.75 3.5H15C15.2833 3.5 15.5208 3.59583 15.7125 3.7875C15.9042 3.97917 16 4.21667 16 4.5C16 4.78333 15.9042 5.02083 15.7125 5.2125C15.5208 5.40417 15.2833 5.5 15 5.5H6.75C6.53333 5.5 6.35417 5.57083 6.2125 5.7125C6.07083 5.85417 6 6.03333 6 6.25C6 6.46667 6.07083 6.64583 6.2125 6.7875C6.35417 6.92917 6.53333 7 6.75 7H15.5C16.2 6.98333 16.7917 6.7375 17.275 6.2625C17.7583 5.7875 18 5.2 18 4.5C18 3.8 17.7583 3.20833 17.275 2.725C16.7917 2.24167 16.2 2 15.5 2H6.25C5.06667 1.98333 4.0625 2.39167 3.2375 3.225C2.4125 4.05833 2 5.06667 2 6.25C2 7.41667 2.4125 8.40833 3.2375 9.225C4.0625 10.0417 5.06667 10.4667 6.25 10.5H15C15.2833 10.5 15.5208 10.5958 15.7125 10.7875C15.9042 10.9792 16 11.2167 16 11.5C16 11.7833 15.9042 12.0208 15.7125 12.2125C15.5208 12.4042 15.2833 12.5 15 12.5H6.25Z" fill="#585880" />
        </svg>

        <span className="font-medium text-[#2E2E49]">{truncateMiddle(doc.file_name)}</span>
      </div>

      {isDocDeleted ? (
        <div className="ml-2.5 mt-1 text-[9px] text-red-500 italic flex items-center gap-1">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-info"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
          This document has been deleted from the workspace
        </div>
      ) : (
        <div className="flex items-center ml-2.5 gap-1">
          <Tooltip title="View" placement="right">
            <button
              type="button"
              className="flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors group hover:bg-gray-50 hover:text-[#5C53C0] text-gray-600 border-0 bg-transparent"
              onClick={() => onOpenDoc(doc)}
            >
              <svg width="15" height="18" viewBox="0 0 22 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10.725 12C11.975 12 13.0375 11.5625 13.9125 10.6875C14.7875 9.8125 15.225 8.75 15.225 7.5C15.225 6.25 14.7875 5.1875 13.9125 4.3125C13.0375 3.4375 11.975 3 10.725 3C9.475 3 8.4125 3.4375 7.5375 4.3125C6.6625 5.1875 6.225 6.25 6.225 7.5C6.225 8.75 6.6625 9.8125 7.5375 10.6875C8.4125 11.5625 9.475 12 10.725 12ZM10.725 10.2C9.975 10.2 9.3375 9.9375 8.8125 9.4125C8.2875 8.8875 8.025 8.25 8.025 7.5C8.025 6.75 8.2875 6.1125 8.8125 5.5875C9.3375 5.0625 9.975 4.8 10.725 4.8C11.475 4.8 12.1125 5.0625 12.6375 5.5875C13.1625 6.1125 13.425 6.75 13.425 7.5C13.425 8.25 13.1625 8.8875 12.6375 9.4125C12.1125 9.9375 11.475 10.2 10.725 10.2ZM10.725 15C8.49167 15 6.45417 14.4 4.6125 13.2C2.77083 12 1.31667 10.4167 0.25 8.45C0.166667 8.3 0.104167 8.14583 0.0625 7.9875C0.0208333 7.82917 0 7.66667 0 7.5C0 7.33333 0.0208333 7.17083 0.0625 7.0125C0.104167 6.85417 0.166667 6.7 0.25 6.55C1.31667 4.58333 2.77083 3 4.6125 1.8C6.45417 0.6 8.49167 0 10.725 0C12.9583 0 14.9958 0.6 16.8375 1.8C18.6792 3 20.1333 4.58333 21.2 6.55C21.2833 6.7 21.3458 6.85417 21.3875 7.0125C21.4292 7.17083 21.45 7.33333 21.45 7.5C21.45 7.66667 21.4292 7.82917 21.3875 7.9875C21.3458 8.14583 21.2833 8.3 21.2 8.45C20.1333 10.4167 18.6792 12 16.8375 13.2C14.9958 14.4 12.9583 15 10.725 15ZM10.725 13C12.6083 13 14.3375 12.5042 15.9125 11.5125C17.4875 10.5208 18.6917 9.18333 19.525 7.5C18.6917 5.81667 17.4875 4.47917 15.9125 3.4875C14.3375 2.49583 12.6083 2 10.725 2C8.84167 2 7.1125 2.49583 5.5375 3.4875C3.9625 4.47917 2.75833 5.81667 1.925 7.5C2.75833 9.18333 3.9625 10.5208 5.5375 11.5125C7.1125 12.5042 8.84167 13 10.725 13Z" fill="#3C3394" />
              </svg>
            </button>
          </Tooltip>
          <Tooltip title="Download" placement="right">
            <button
              type="button"
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition-colors border-0 bg-transparent ${isDownloading ? 'opacity-60 cursor-not-allowed' : 'hover:bg-gray-50 hover:text-[#5C53C0] text-gray-600'}`}
              onClick={() => !isDownloading && onDownloadDoc(doc, compoundId)}
            >
              <svg width="15" height="18" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M8 11.575C7.86667 11.575 7.74167 11.5542 7.625 11.5125C7.50833 11.4708 7.4 11.4 7.3 11.3L3.7 7.7C3.5 7.5 3.40417 7.26667 3.4125 7C3.42083 6.73333 3.51667 6.5 3.7 6.3C3.9 6.1 4.1375 5.99583 4.4125 5.9875C4.6875 5.97917 4.925 6.075 5.125 6.275L7 8.15V1C7 0.716667 7.09583 0.479167 7.2875 0.2875C7.47917 0.0958333 7.71667 0 8 0C8.28333 0 8.52083 0.0958333 8.7125 0.2875C8.90417 0.479167 9 0.716667 9 1V8.15L10.875 6.275C11.075 6.075 11.3125 5.97917 11.5875 5.9875C11.8625 5.99583 12.1 6.1 12.3 6.3C12.4833 6.5 12.5792 6.73333 12.5875 7C12.5958 7.26667 12.5 7.5 12.3 7.7L8.7 11.3C8.6 11.4 8.49167 11.4708 8.375 11.5125C8.25833 11.5542 8.13333 11.575 8 11.575ZM2 16C1.45 16 0.979167 15.8042 0.5875 15.4125C0.195833 15.0208 0 14.55 0 14V12C0 11.7167 0.0958333 11.4792 0.2875 11.2875C0.479167 11.0958 0.716667 11 1 11C1.28333 11 1.52083 11.0958 1.7125 11.2875C1.90417 11.4792 2 11.7167 2 12V14H14V12C14 11.7167 14.0958 11.4792 14.2875 11.2875C14.4792 11.0958 14.7167 11 15 11C15.2833 11 15.5208 11.0958 15.7125 11.2875C15.9042 11.4792 16 11.7167 16 12V14C16 14.55 15.8042 15.0208 15.4125 15.4125C15.0208 15.8042 14.55 16 14 16H2Z" fill="#3C3394" />
              </svg>
              {isDownloading && (
                <span className="ml-1 text-[9px] text-blue-500 animate-pulse">...</span>
              )}
            </button>
          </Tooltip>
          {embeddingControl}
        </div>
      )}
    </div>
  );
};

DocumentItem.propTypes = {
  doc: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    file_name: PropTypes.string.isRequired,
    file_url: PropTypes.string.isRequired,
    embedding_completed: PropTypes.bool,
    is_deleted: PropTypes.bool
  }).isRequired,
  activityId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  embeddingInfo: PropTypes.object,
  onRetryEmbedding: PropTypes.func.isRequired,
  onOpenDoc: PropTypes.func.isRequired,
  onDownloadDoc: PropTypes.func.isRequired,
  onReferenceDoc: PropTypes.func.isRequired,
  isDownloading: PropTypes.bool.isRequired,
  isReferencing: PropTypes.bool.isRequired,
  shouldFade: PropTypes.bool.isRequired
};

function getActivityAction(activity) {
  switch (activity.activity_type) {
    case 'workspace_created': return 'created the workspace';
    case 'document_uploaded': {
      const _docs = activity.entity?.documents || [];
      const _cnt = _docs.length || 1;
      const _agent = activity.agent?.agent_card_name || activity.agent?.agent_name;
      if (_agent) {
        return <>uploaded {_cnt} file{_cnt > 1 ? 's' : ''} in <span className="font-semibold text-[#3C3394]">{_agent}</span></>;
      }
      return `uploaded ${_cnt} file${_cnt > 1 ? 's' : ''}`;
    }
    case 'document_removed': {
      const name = activity.entity?.file_name || activity.details?.file_name || '';
      return <>removed document {name ? <span className="font-medium text-[#3C3B69]">"{name}"</span> : ''}</>;
    }
    case 'workspace_member_added': return getMemberAddedAction(activity);
    case 'workspace_updated': return getWorkspaceUpdatedAction(activity);
    case 'workspace_expiry_updated': return getExpiryUpdatedAction(activity);
    case 'agent_added_to_workspace': return getAgentAddedAction(activity);
    case 'agent_removed_from_workspace': return getAgentRemovedAction(activity);
    case 'documents_summarized': return 'summarized documents';
    case 'rfp_analyzed': return `analyzed RFP for project "${activity.details?.project_name || 'Unknown'}"`;
    case 'proposal_generated': return `generated a proposal using ${activity.agent?.agent_card_name || activity.agent?.agent_name || 'RFP Creator'}`;
    case 'agent_activity': {
      const agentName = activity.agent?.agent_card_name || activity.agent?.agent_name;
      if (activity.entity_type === 'DOCUMENT_LIST') {
        return agentName
          ? <>generated documents via <span className="font-semibold text-[#3C3394]">{agentName}</span></>
          : 'generated documents';
      }
      return agentName
        ? <>performed an action via <span className="font-semibold text-[#3C3394]">{agentName}</span></>
        : 'performed an agent action';
    }
    default: return (activity.activity_type || '').replaceAll('_', ' ');
  }
}

function getMemberAddedAction(activity) {
  const members = activity.details?.members || [];
  const count = activity.details?.member_count || members.length || 0;
  if (count > 1) {
    const emails = members.map(m => m.member_email).filter(Boolean);
    if (emails.length > 0) {
      if (emails.length === 2 && count === 2) {
        return <>added members <span className="font-medium text-[#3C3B69]">"{emails[0]}"</span> and <span className="font-medium text-[#3C3B69]">"{emails[1]}"</span></>;
      }
      if (emails.length <= 3) {
        const last = emails.pop();
        return <> added members {emails.map((e) => <React.Fragment key={`email-${e}`}><span className="font-medium text-[#3C3B69]">"{e}"</span>, </React.Fragment>)} and <span className="font-medium text-[#3C3B69]">"{last}"</span></>;
      }
      return <>added members <span className="font-medium text-[#3C3B69]">"{emails[0]}"</span>, <span className="font-medium text-[#3C3B69]">"{emails[1]}"</span> and {count - 2} other{count - 2 > 1 ? 's' : ''}</>;
    }
    return <>added {count} members to the workspace</>;
  }
  const email = members[0]?.member_email || activity.details?.member_email || '';
  return <>added member {email ? <span className="font-medium text-[#3C3B69]">"{email}"</span> : null}</>;
}

function getWorkspaceUpdatedAction(activity) {
  const { old_name, new_name, old_description, new_description } = activity.details || {};
  const nameChanged = old_name !== new_name;
  const descChanged = old_description !== new_description;
  if (nameChanged && descChanged) return <>updated workspace name to <span className="font-medium text-[#3C3B69]">"{new_name}"</span> and revised description</>;
  if (nameChanged) return <>updated workspace name to <span className="font-medium text-[#3C3B69]">"{new_name}"</span></>;
  if (descChanged) return <>updated the workspace description</>;
  return <>updated the workspace settings</>;
}

function getExpiryUpdatedAction(activity) {
  const { new_expires_at, old_expires_at, is_expired } = activity.details || {};
  if (is_expired) return <>marked the workspace as expired</>;
  if (new_expires_at) {
    const newDate = new Date(new_expires_at).toLocaleDateString();
    const oldDate = old_expires_at ? new Date(old_expires_at).toLocaleDateString() : null;
    if (oldDate) return <>changed workspace expiry from <span className="font-medium text-[#3C3B69]">{oldDate}</span> to <span className="font-medium text-[#3C3B69]">{newDate}</span></>;
    return <>updated workspace expiry to <span className="font-medium text-[#3C3B69]">{newDate}</span></>;
  }
  return <>updated workspace expiry settings</>;
}

function getAgentAddedAction(activity) {
  const agents = activity.details?.agents || [];
  const count = activity.details?.agent_count || agents.length || 0;
  if (count > 1) {
    const names = agents.map(a => a.agent_name).filter(Boolean);
    if (names.length > 0) {
      if (names.length === 2 && count === 2) return <>added agents <span className="font-medium text-[#3C3B69]">"{names[0]}"</span> and <span className="font-medium text-[#3C3B69]">"{names[1]}"</span></>;
      if (names.length <= 3) {
        const last = names.pop();
        return <> added agents {names.map((n) => <React.Fragment key={`agent-add-${n}`}><span className="font-medium text-[#3C3B69]">"{n}"</span>, </React.Fragment>)} and <span className="font-medium text-[#3C3B69]">"{last}"</span></>;
      }
      return <>added agents <span className="font-medium text-[#3C3B69]">"{names[0]}"</span>, <span className="font-medium text-[#3C3B69]">"{names[1]}"</span> and {count - 2} other{count - 2 > 1 ? 's' : ''}</>;
    }
    return <>added {count} agents to the workspace</>;
  }
  const name = agents[0]?.agent_name || activity.details?.agent_name || '';
  return <>added agent {name ? <span className="font-medium text-[#3C3B69]">"{name}"</span> : null}</>;
}

function getAgentRemovedAction(activity) {
  const agents = activity.details?.agents || [];
  const count = activity.details?.agent_count || agents.length || 0;
  if (count > 1) {
    const names = agents.map(a => a.agent_name).filter(Boolean);
    if (names.length > 0) {
      if (names.length === 2 && count === 2) return <>removed agents <span className="font-medium text-[#3C3B69]">"{names[0]}"</span> and <span className="font-medium text-[#3C3B69]">"{names[1]}"</span></>;
      if (names.length <= 3) {
        const last = names.pop();
        return <> removed agents {names.map((n) => <React.Fragment key={`agent-rem-${n}`}><span className="font-medium text-[#3C3B69]">"{n}"</span>, </React.Fragment>)} and <span className="font-medium text-[#3C3B69]">"{last}"</span></>;
      }
      return <>removed agents <span className="font-medium text-[#3C3B69]">"{names[0]}"</span>, <span className="font-medium text-[#3C3B69]">"{names[1]}"</span> and {count - 2} other{count - 2 > 1 ? 's' : ''}</>;
    }
    return <>removed {count} agents from the workspace</>;
  }
  const name = agents[0]?.agent_name || activity.details?.agent_name || '';
  return <>removed agent {name ? <span className="font-medium text-[#3C3B69]">"{name}"</span> : null}</>;
}

const ActivityItem = ({
  activity,
  isCurrentUser,
  userColor,
  onOpenModal,
  getEmbeddingStatus,
  onRetryEmbedding,
  downloadingDocId,
  referencingDocId,
  onDownloadDoc,
  onReferenceDoc,
  onOpenDoc
}) => {
  const user = activity.user ? `${activity.user.first_name || ''} ${activity.user.last_name || ''}`.trim() : 'Unknown';
  const initials = activity.user ? `${(activity.user.first_name || '').charAt(0)}${(activity.user.last_name || '').charAt(0)}`.toUpperCase() : '?';
  const profilePic = activity.user?.profile_pic;

  const shouldFade = false;

  const action = getActivityAction(activity);

  const activityContent = (
    <div className={`relative flex items-start gap-3 pb-4 last:pb-0 ${shouldFade ? 'opacity-50' : ''}`}>
      <div className="relative z-10 flex-shrink-0">
        {profilePic ? (
          <div className="w-[24px] h-[24px] rounded-full ring-2 ring-white overflow-hidden">
            <img
              src={`data:image/jpeg;base64,${profilePic}`}
              alt={user}
              className="w-full h-full object-cover"
              onError={e => {
                e.target.style.display = 'none';
                if (e.target.nextElementSibling) {
                  e.target.nextElementSibling.style.display = 'flex';
                }
              }}
            />
            <div
              className="w-full h-full rounded-full flex items-center justify-center text-white text-[9px] font-semibold"
              style={{ backgroundColor: userColor, display: 'none' }}
            >
              {initials}
            </div>
          </div>
        ) : (
          <div
            className="w-[24px] h-[24px] rounded-full flex items-center justify-center text-white text-[9px] font-semibold ring-2 ring-white"
            style={{ backgroundColor: userColor }}
          >
            {initials}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0 pt-0 overflow-hidden">
        <div className="text-[12px] text-gray-700 leading-snug break-words">
          <span className="font-semibold text-[#3C3B69] break-words">{isCurrentUser ? 'You' : user}</span>
          <span className="text-[#26215B] break-words"> {action}</span>

          {activity.details?.summary && (
            <div className="text-[11px] text-[#366BFF] rounded-sm p-1 font-medium">
              <div className="flex items-center gap-2 font-medium text-[#3C3B69] ">
                {/* <span>Summary:</span> */}
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, height: 'auto', lineHeight: '16px' }}
                  onClick={e => { e.stopPropagation(); onOpenModal(null, activity.details.summary); }}
                >
                  View summary
                </Button>
              </div>
              {/* <div className="whitespace-pre-line max-h-[36px] overflow-hidden text-ellipsis">{activity.details.summary}</div> */}
            </div>
          )}

          {(activity.details?.title || activity.details?.message) && (
            <div className="mt-1 flex flex-col gap-0.5">
              {activity.details.title && (
                <span className="text-[11px] font-semibold text-[#3C3394] leading-snug">{activity.details.title}</span>
              )}
              {activity.details.message && (
                <span className="text-[11px] text-[#585880] leading-snug">{activity.details.message}</span>
              )}
            </div>
          )}

          {activity.entity_type === 'DOCUMENT_LIST' && activity.entity?.documents?.length > 0 && (
            <div className="mt-1.5 bg-[#F6F6FD] rounded-lg pl-1.5 pr-4 py-2 w-full">
              {/* Agent + group context badges */}
              {(activity.agent || activity.details?.group_name) && (
                <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                  {activity.agent && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#EAE8FF] text-[#5C53C0] rounded-full text-[9px] font-medium">
                      {activity.agent.agent_logo && (
                        <img src={activity.agent.agent_logo} alt="" className="w-3 h-3 rounded-full object-cover" onError={e => { e.target.style.display = 'none'; }} />
                      )}
                      {activity.agent.agent_name}
                    </span>
                  )}
                  {activity.details?.group_name && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F0EEFF] text-[#6B5DCC] rounded-full text-[9px] font-medium border border-[#D5CFFF]">
                      <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>
                      {activity.details.group_name}
                    </span>
                  )}
                </div>
              )}
              {activity.entity.documents.map((doc) => (
                <DocumentItem
                  key={doc.id}
                  doc={doc}
                  activityId={activity.id}
                  embeddingInfo={getEmbeddingStatus(doc.file_url)}
                  onRetryEmbedding={() => onRetryEmbedding(activity.agent_id || activity.agent?.id || activity.entity?.agent_id, doc.id)}
                  onOpenDoc={onOpenDoc}
                  onDownloadDoc={onDownloadDoc}
                  onReferenceDoc={onReferenceDoc}
                  isDownloading={downloadingDocId === `${activity.id}_${doc.id}`}
                  isReferencing={referencingDocId === doc.id}
                  shouldFade={shouldFade}
                />
              ))}
            </div>
          )}

          {activity.entity_type === 'DOCUMENT' && activity.entity && (
            <div className="mt-1.5 bg-[#F6F6FD] rounded-lg pl-1.5 pr-4 py-2 w-full">
               <DocumentItem
                  doc={activity.entity}
                  activityId={activity.id}
                  embeddingInfo={getEmbeddingStatus(activity.entity.file_url)}
                  onRetryEmbedding={() => onRetryEmbedding(activity.agent_id || activity.agent?.id || activity.entity?.agent_id, activity.entity.id)}
                  onOpenDoc={onOpenDoc}
                  onDownloadDoc={onDownloadDoc}
                  onReferenceDoc={onReferenceDoc}
                  isDownloading={downloadingDocId === `${activity.id}_${activity.entity.id}`}
                  isReferencing={referencingDocId === activity.entity.id}
                  shouldFade={shouldFade}
                />
            </div>
          )}

          {activity.activity_type === 'rfp_analyzed' && (activity.details?.response || activity.entity?.documents) && (
            <div className="mt-2 space-y-2">
              <div className="flex flex-col gap-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#EAE8FF] text-[#5C53C0] rounded-full text-[10px] font-medium w-fit">
                  <FileChartColumn size={10} />
                  {activity.details?.project_name || 'Project'}
                </span>
                {activity.details?.rfp_count && (
                  <span className="text-[9px] text-[#717196]">
                    {activity.details.rfp_count} RFP{activity.details.rfp_count > 1 ? 's' : ''} processed
                  </span>
                )}
              </div>

              {!activity.entity?.documents?.length && (activity.details?.response?.rfp_urls || activity.details?.rfp_urls) && (
                <div className="space-y-1">
                  <div className="text-[9px] text-[#717196] font-medium">Source Files:</div>
                  {(activity.details.response?.rfp_urls || activity.details.rfp_urls).map((url, idx) => {
                    const fileName = decodeURIComponent(url.split('/').pop()?.split('?')[0] || `file_${idx + 1}`);
                    return (
                      <div key={`${activity.id}_src_${idx}`} className="flex items-center gap-2 p-1.5 bg-[#F6F6FD] rounded-md border border-[#DEE4EE]">
                        <FileText size={10} className="text-[#5C53C0] flex-shrink-0" />
                        <span className="text-[9px] text-[#3C3B69] truncate flex-1" title={url}>
                          {fileName}
                        </span>
                        <Tooltip title="Open" placement="top">
                          <button
                            type="button"
                            onClick={() => globalThis.open(url, '_blank')}
                            className="p-1 rounded hover:bg-[#EAE8FF] text-[#5C53C0] transition-colors border-0 bg-transparent"
                          >
                            <ExternalLink size={10} />
                          </button>
                        </Tooltip>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activity.activity_type === 'proposal_generated' && activity.details && (
            <div className="mt-2 space-y-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#EAE8FF] text-[#5C53C0] rounded-full text-[10px] font-medium">
                  <FileText size={10} />
                  {activity.agent?.agent_card_name || activity.agent?.agent_name || 'RFP Creator'}
                </span>
                {activity.details.response?.status === 'success' && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full text-[9px] font-medium">
                    <CheckCircle size={8} />
                    Success
                  </span>
                )}
              </div>

              {activity.details.docx_url && (
                <div className="flex items-center gap-2 p-2 bg-[#F0FDF4] rounded-lg border border-green-100">
                  <div className="flex items-center justify-center w-6 h-6 rounded-full bg-green-200 flex-shrink-0">
                    <FileText size={12} className="text-green-700" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-medium text-green-800">Generated Proposal</div>
                    <div className="text-[9px] text-green-600 truncate" title={activity.details.docx_url}>
                      {decodeURIComponent(activity.details.docx_url.split('/').pop()?.split('?')[0] || 'proposal.docx')}
                    </div>
                  </div>
                  <Tooltip title="Open Proposal" placement="top">
                    <button
                      type="button"
                      onClick={() => globalThis.open(activity.details.docx_url, '_blank')}
                      className="p-1.5 rounded-md hover:bg-green-200 text-green-700 transition-colors border-0 bg-transparent"
                    >
                      <ExternalLink size={12} />
                    </button>
                  </Tooltip>
                  <Tooltip title="Download Proposal" placement="top">
                    <button
                      type="button"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = activity.details.docx_url;
                        link.download = decodeURIComponent(activity.details.docx_url.split('/').pop()?.split('?')[0] || 'proposal.docx');
                        document.body.appendChild(link);
                        link.click();
                        link.remove();
                      }}
                      className="p-1.5 rounded-md hover:bg-green-200 text-green-700 transition-colors border-0 bg-transparent"
                    >
                      <Download size={12} />
                    </button>
                  </Tooltip>
                </div>
              )}

              {activity.details.response?.message && (
                <div className="text-[9px] text-[#717196] italic">
                  {activity.details.response.message}
                </div>
              )}
            </div>
          )}

          {activity.entity_type === 'DOCUMENT' && activity.entity?.file_name && (
            <div className="mt-1.5 bg-[#F6F6FD] rounded-lg pl-1.5 pr-4 py-2 w-full">
              {activity.activity_type === 'document_removed' ? (
                <div className="flex items-center gap-1.5 px-2 py-1.5 bg-red-50 border border-red-100 rounded-lg opacity-60">
                  <svg width="10" height="12" viewBox="0 0 20 13" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M6.25 12.5C4.51667 12.5 3.04167 11.8917 1.825 10.675C0.608333 9.45833 0 7.98333 0 6.25C0 4.51667 0.608333 3.04167 1.825 1.825C3.04167 0.608333 4.51667 0 6.25 0H15.5C16.75 0 17.8125 0.4375 18.6875 1.3125C19.5625 2.1875 20 3.25 20 4.5C20 5.75 19.5625 6.8125 18.6875 7.6875C17.8125 8.5625 16.75 9 15.5 9H6.75C5.98333 9 5.33333 8.73333 4.8 8.2C4.26667 7.66667 4 7.01667 4 6.25C4 5.48333 4.26667 4.83333 4.8 4.3C5.33333 3.76667 5.98333 3.5 6.75 3.5H15C15.2833 3.5 15.5208 3.59583 15.7125 3.7875C15.9042 3.97917 16 4.21667 16 4.5C16 4.78333 15.9042 5.02083 15.7125 5.2125C15.5208 5.40417 15.2833 5.5 15 5.5H6.75C6.53333 5.5 6.35417 5.57083 6.2125 5.7125C6.07083 5.85417 6 6.03333 6 6.25C6 6.46667 6.07083 6.64583 6.2125 6.7875C6.35417 6.92917 6.53333 7 6.75 7H15.5C16.2 6.98333 16.7917 6.7375 17.275 6.2625C17.7583 5.7875 18 5.2 18 4.5C18 3.8 17.7583 3.20833 17.275 2.725C16.7917 2.24167 16.2 2 15.5 2H6.25C5.06667 1.98333 4.0625 2.39167 3.2375 3.225C2.4125 4.05833 2 5.06667 2 6.25C2 7.41667 2.4125 8.40833 3.2375 9.225C4.0625 10.0417 5.06667 10.4667 6.25 10.5H15C15.2833 10.5 15.5208 10.5958 15.7125 10.7875C15.9042 10.9792 16 11.2167 16 11.5C16 11.7833 15.9042 12.0208 15.7125 12.2125C15.5208 12.4042 15.2833 12.5 15 12.5H6.25Z" fill="#585880" />
                  </svg>
                  <span className="text-[10px] text-red-700 font-medium flex-1 line-through" title={activity.entity.file_name}>{truncateMiddle(activity.entity.file_name)}</span>
                  <span className="text-[9px] text-red-500 font-semibold flex-shrink-0">Removed</span>
                </div>
              ) : (
                <DocumentItem
                  doc={activity.entity}
                  activityId={activity.id}
                  embeddingInfo={getEmbeddingStatus(activity.entity.file_url)}
                  onRetryEmbedding={() => onRetryEmbedding(activity.agent_id || activity.agent?.id || activity.entity?.agent_id, activity.entity.id)}
                  onOpenDoc={(doc) => onOpenDoc(doc, activity.details?.summary)}
                  onDownloadDoc={onDownloadDoc}
                  onReferenceDoc={onReferenceDoc}
                  isDownloading={downloadingDocId === activity.id}
                  isReferencing={referencingDocId === activity.id}
                  shouldFade={shouldFade}
                />
              )}
            </div>
          )}
          {activity.entity_type !== 'DOCUMENT_LIST' && activity.entity_type !== 'DOCUMENT' && activity.details?.file_name && activity.entity?.file_url && (
            <div className="mt-1.5 bg-[#F6F6FD] rounded-lg pl-1.5 pr-4 py-2 w-full">
              <DocumentItem
                doc={activity.entity}
                activityId={activity.id}
                embeddingInfo={getEmbeddingStatus(activity.entity.file_url)}
                onRetryEmbedding={() => onRetryEmbedding(activity.agent_id || activity.agent?.id || activity.entity?.agent_id, activity.entity.id)}
                onOpenDoc={(doc) => onOpenDoc(doc, activity.details?.summary)}
                onDownloadDoc={onDownloadDoc}
                onReferenceDoc={onReferenceDoc}
                isDownloading={downloadingDocId === activity.id}
                isReferencing={referencingDocId === activity.id}
                shouldFade={shouldFade}
              />
            </div>
          )}
        </div>
        <div className={`text-[10px] text-[#717196] mt-1 flex items-center gap-1`}>
          <Clock size={9} /> {new Date(activity.created_at).toLocaleString()}
        </div>
      </div>
    </div>
  );

  return shouldFade ? (
    <Tooltip
      title="This document has been deleted from the workspace"
      placement="top"
    >
      <div className="cursor-not-allowed">
        {activityContent}
      </div>
    </Tooltip>
  ) : activityContent;
};

ActivityItem.propTypes = {
  activity: PropTypes.object.isRequired,
  isCurrentUser: PropTypes.bool.isRequired,
  userColor: PropTypes.string.isRequired,
  onOpenModal: PropTypes.func.isRequired,
  getEmbeddingStatus: PropTypes.func.isRequired,
  onRetryEmbedding: PropTypes.func.isRequired,
  downloadingDocId: PropTypes.string,
  referencingDocId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onDownloadDoc: PropTypes.func.isRequired,
  onReferenceDoc: PropTypes.func.isRequired,
  onOpenDoc: PropTypes.func.isRequired
};

function activityMatchesQuery(activity, query) {
  const actType = (activity.activity_type || '').toLowerCase();
  const userName = `${activity.user?.first_name || ''} ${activity.user?.last_name || ''}`.toLowerCase();
  const agentName = (activity.details?.agent_name || '').toLowerCase();
  const fileName = (activity.details?.file_name || '').toLowerCase();
  const memberEmail = (activity.details?.member_email || '').toLowerCase();
  const activityType = actType.replaceAll('_', ' ');
  return userName.includes(query) || agentName.includes(query) || fileName.includes(query) ||
    memberEmail.includes(query) || activityType.includes(query);
}

function passesUserFilter(activity, selectedUser) {
  if (selectedUser.length === 0) return true;
  const userId = activity.user?.id || activity.user?.user_id || activity.user?.email;
  return selectedUser.includes(userId);
}

function passesFilesFilter(actType, filesFilter) {
  if (filesFilter === 'all') return true;
  const isFileActivity = actType.includes('file') || actType.includes('upload') || actType.includes('attach');
  if (filesFilter === 'yes') return isFileActivity;
  if (filesFilter === 'no') return !isFileActivity;
  return true;
}

function passesDocsFilter(actType, docsFilter) {
  if (docsFilter === 'all') return true;
  const isDocActivity = actType.includes('document') || actType.includes('summariz') || actType.includes('generated') || actType.includes('embed');
  if (docsFilter === 'yes') return isDocActivity;
  if (docsFilter === 'no') return !isDocActivity;
  return true;
}

const filterActivities = (activities, { selectedUser, filesFilter, docsFilter }, searchQuery) => {
  return activities.filter(activity => {
    const actType = (activity.activity_type || '').toLowerCase();
    if (!passesUserFilter(activity, selectedUser)) return false;
    if (!passesFilesFilter(actType, filesFilter)) return false;
    if (!passesDocsFilter(actType, docsFilter)) return false;
    if (searchQuery.trim()) return activityMatchesQuery(activity, searchQuery.toLowerCase());
    return true;
  });
};

const renderMaxTagPlaceholder = (omittedValues) => (
  <span className='bg-[#EAE8FF] text-[#2E2E49] text-xs font-medium p-1 rounded-full'>
    {omittedValues.length} Selected
  </span>
);

const ActivityThread = ({ onAddDocumentReference }) => {
  const dispatch = useDispatch();
  const { currentActiveWorkspace, currentActiveWorkspaceSession, currentActiveWorkspaceAgent, newWorkspaceConversation, workspaceDetails } = useSelector(state => state.workspace);
  const workspaceDetailsData = workspaceDetails?.data;
  const activityThread = useSelector(state => state.workspace.activityThread?.data);
  const activityThreadLoading = useSelector(state => state.workspace.activityThread?.loading) || false;
  const cursor = useSelector(state => state.workspace.activityThread?.cursor);
  const hasMore = useSelector(state => state.workspace.activityThread?.hasMore);
  const documentEmbedding = useSelector(state => state.notifications.documentEmbedding?.data) || [];
  const activities = activityThread?.activities || [];

  // Refs for scroll handling and pagination
  const scrollContainerRef = useRef(null);
  const prevScrollHeightRef = useRef(0);
  const prevFirstActivityIdRef = useRef(null);
  const isFirstLoadRef = useRef(true);

  // Pull to Refresh state
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartYRef = useRef(0);
  const isPullingRef = useRef(false);

  // Helper function to get embedding status for a document by matching s3_key with file_url
  const getEmbeddingStatus = (fileUrl) => {
    if (!fileUrl || !documentEmbedding?.length) return null;

    const matchingNotifications = documentEmbedding.filter(e =>
      e.s3_key && fileUrl?.includes(e.s3_key)
    );

    if (matchingNotifications.length > 0) {
      return matchingNotifications[matchingNotifications.length - 1];
    }

    return null;
  };

  const [modalVisible, setModalVisible] = useState(false);
  const [modalDoc, setModalDoc] = useState(null);
  const [modalSummary, setModalSummary] = useState(null);
  const [modalUrl, setModalUrl] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  // Search and Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState([]);
  const [filesFilter, setFilesFilter] = useState('all');
  const [docsFilter, setDocsFilter] = useState('all');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const filterPanelRef = useRef(null);
  const filterToggleRef = useRef(null);
  // Close filter panel on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      const isAntPopup = event.target.closest('.ant-select-dropdown');
      if (isAntPopup) return;
      if (
        filterPanelRef.current &&
        !filterPanelRef.current.contains(event.target) &&
        !filterToggleRef.current?.contains(event.target)
      ) {
        setShowFilterPanel(false);
      }
    }
    if (showFilterPanel) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showFilterPanel]);

  const hasActiveFilters = selectedUser.length > 0 || filesFilter !== 'all' || docsFilter !== 'all';

  const clearAllFilters = () => {
    setSelectedUser([]);
    setFilesFilter('all');
    setDocsFilter('all');
  };

  // Load more activities using cursor
  const loadMore = () => {
    if (cursor && !activityThreadLoading && hasMore) {
      dispatch(fetchActivityThread({
        workspaceId: currentActiveWorkspace.id,
        agentId: currentActiveWorkspaceAgent?.agent_id,
        size: 10,
        order: 'desc',
        cursor: cursor,
        append: true
      }));
    }
  };

  // Pull to Refresh Handlers
  const handleTouchStart = (e) => {
    if (scrollContainerRef.current?.scrollTop === 0) {
      pullStartYRef.current = e.targetTouches[0].clientY;
      isPullingRef.current = true;
    }
  };

  const handleTouchMove = (e) => {
    if (!isPullingRef.current || !scrollContainerRef.current) return;

    const currentY = e.targetTouches[0].clientY;
    const diff = currentY - pullStartYRef.current; // Positive if pulling down

    if (scrollContainerRef.current.scrollTop === 0 && diff > 0) {
      setPullDistance(Math.min(diff * 0.4, 80)); // Dampen and cap
    } else {
      setPullDistance(0);
      isPullingRef.current = false;
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance > 40 && hasMore && !activityThreadLoading) {
      loadMore();
    }
    setPullDistance(0);
    isPullingRef.current = false;
  };

  // Wheel support for desktop "overscroll" detection - only loads when deliberately scrolling UP at the very top
  const handleWheel = (e) => {
    const container = scrollContainerRef.current;
    if (!container) return;

    // Only trigger when at the very top (scrollTop === 0) and scrolling UP (deltaY < 0)
    if (container.scrollTop === 0 && e.deltaY < 0) {
      if (!activityThreadLoading && hasMore && cursor) {
        setPullDistance(prev => {
          const newDist = prev + Math.abs(e.deltaY * 0.3); // Reduced sensitivity
          if (newDist > 80) { // Increased threshold for more deliberate action
            loadMore();
            return 0; // Reset after trigger
          }
          return Math.min(newDist, 80);
        });

        // Reset pull distance if they stop scrolling (debounce)
        if (globalThis.activityPullResetTimer) clearTimeout(globalThis.activityPullResetTimer);
        globalThis.activityPullResetTimer = setTimeout(() => setPullDistance(0), 300);
      }
    } else {
      // Reset pull distance when not at top
      setPullDistance(0);
    }
  };

  // Handle scroll position maintenance when leading history
  useLayoutEffect(() => {
    if (!activities || activities.length === 0) return;

    const currentFirstActivity = activities[0];
    const currentFirstId = currentFirstActivity?.id;

    // If we have a previous ID, and it's different (implies prepend), adjust scroll
    if (prevFirstActivityIdRef.current && currentFirstId !== prevFirstActivityIdRef.current && scrollContainerRef.current) {
      const newScrollHeight = scrollContainerRef.current.scrollHeight;
      const scrollDiff = newScrollHeight - prevScrollHeightRef.current;

      if (scrollDiff > 0) {
        scrollContainerRef.current.scrollTop += scrollDiff;
      }
    }

    // Update refs for next render
    prevFirstActivityIdRef.current = currentFirstId;
    if (scrollContainerRef.current) {
      prevScrollHeightRef.current = scrollContainerRef.current.scrollHeight;
    }
  }, [activities]);

  // Scroll to bottom on first load
  useEffect(() => {
    if (isFirstLoadRef.current && activities.length > 0 && scrollContainerRef.current) {
      // Use setTimeout to ensure DOM has rendered
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
        isFirstLoadRef.current = false;
      }, 100);
    }
  }, [activities]);

  // Filter and search activities
  const filteredActivities = filterActivities(activities, { selectedUser, filesFilter, docsFilter }, searchQuery);

  // Reverse the activities so newest appears at the bottom
  const displayActivities = [...filteredActivities].reverse();

  const openModalWithDoc = async (doc, summary) => {
    if (doc) {
      const type = (doc.file_type || '').toLowerCase();
      // Only open in modal if supported (PDF or Text as per DocumentModal)
      const isSupported = type.includes('pdf') || type.includes('text');

      if (!isSupported) {
        handleViewDocument(doc.file_url, doc.id);
        return;
      }
    }

    setModalDoc(doc);
    setModalSummary(summary || null);
    setModalVisible(true);
    if (doc) {
      setModalLoading(true);
      setModalUrl(null);
      try {
        const url = await getPresignedUrl(doc.file_url);
        setModalUrl(url);
      } catch {
        setModalUrl(null);
      }
      setModalLoading(false);
    } else {
      setModalUrl(null);
      setModalLoading(false);
    }
  };

  const handleModalClose = () => {
    setModalVisible(false);
    setModalDoc(null);
    setModalUrl(null);
    setModalLoading(false);
  };

  const handleModalOpenInNewTab = (url) => {
    globalThis.open(url, '_blank');
  };

  const { downloadingDocId, referencingDocId, handleDownloadDocument, handleReferenceDocument, handleViewDocument } = useDocumentLoader(onAddDocumentReference);

  const handleRetryEmbedding = async (agentId, attachmentId) => {
    if (!currentActiveWorkspace?.id || !attachmentId) return;
    try {
      await dispatch(embedDocumentByAttachments({
        workspaceId: currentActiveWorkspace.id,
        // agentId: finalAgentId,
        attachmentIds: [attachmentId]
      })).unwrap();
      message.success("Embedding started");
    } catch (error) {
      console.error('Retry embedding error:', error);
      message.error("Failed to embedding");
    }
  };

  useEffect(() => {
    if (currentActiveWorkspace?.id) {
      dispatch(fetchActivityThread({ workspaceId: currentActiveWorkspace.id, agentId: currentActiveWorkspaceAgent?.agent_id }));
    }
  }, [dispatch, currentActiveWorkspace, currentActiveWorkspaceAgent]);

  const showActivityThread = currentActiveWorkspace && ((currentActiveWorkspaceSession?.workspace?.workspace_id === currentActiveWorkspace.id) || newWorkspaceConversation) || false;

  const generateUserColor = (userId) => {
    if (!userId) return '#6366F1';
    let hash = 0;
    const str = userId.toString();
    for (let i = 0; i < str.length; i++) {
      const char = str.codePointAt(i) ?? 0;
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    const hue = Math.abs(hash) % 360;
    const saturation = 65 + (Math.abs(hash >> 8) % 20);
    const lightness = 45 + (Math.abs(hash >> 16) % 15);
    return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
  };

  return (
    <div
      className={`h-full w-full bg-white flex flex-col overflow-hidden overflow-x-hidden transition-all duration-300 ease-in-out ${currentActiveWorkspace ? 'opacity-100' : 'opacity-0'
        }`}
    >
      <DocumentModal
        visible={modalVisible}
        loading={modalLoading}
        doc={modalDoc}
        summary={modalSummary}
        url={modalUrl}
        onClose={handleModalClose}
        onOpenInNewTab={handleModalOpenInNewTab}
      />
      {showActivityThread && (
        <>
          <div className="px-3 py-2 bg-white flex-shrink-0">
            {/* Title Row */}
            {/* <div className="flex items-center justify-between mb-2">
              <div className="font-semibold text-[#585880] text-lg">Activity</div>
              <span className="text-[10px] text-[#717196] bg-[#EAE8FF] px-1.5 py-0.5 rounded-full font-medium">
                {filteredActivities.length}
              </span>
            </div> */}
            {/* Search + Filter Row */}
            <div className="flex items-center gap-2 relative">
              <div className='flex flex-1 rounded-xl p-px bg-[#DEE4EE] [&:focus-within]:[background:linear-gradient(197.24deg,#DC7CEF_7.49%,#4495EB_40.79%,#66CCE5_71.62%)]'>
                <Input
                  placeholder="Search activities..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  allowClear
                  prefix={<SearchOutlined className='text-[#585880] text-lg font-semibold mr-2 ml-2' />}
                  className='flex-1 w-full h-8 !border-0 !shadow-none rounded-[11px] [&_input::placeholder]:text-[#A4A3BE] [&.ant-input-affix-wrapper-focused]:!bg-[#EAE8FF] [&.ant-input-affix-wrapper-focused_input]:!bg-[#EAE8FF]'
                />
              </div>
              <div className='rounded-xl p-px flex-shrink-0'
                style={{ background: showFilterPanel ? 'linear-gradient(197.24deg, #DC7CEF 7.49%, #4495EB 40.79%, #66CCE5 71.62%)' : '#DEE4EE' }}
              >
                <button
                  ref={filterToggleRef}
                  type='button'
                  className={`p-2 rounded-[11px] transition-colors ${showFilterPanel ? 'bg-[#EAE8FF]' : 'bg-white hover:bg-[#DDD8FF]'}`}
                  aria-label='Filter activities'
                  onClick={() => setShowFilterPanel(prev => !prev)}
                >
                  <span className='relative'>
                    <svg width="14" height="14" viewBox="0 0 17 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M7.02059 16C6.73725 16 6.49975 15.9042 6.30809 15.7125C6.11642 15.5208 6.02059 15.2833 6.02059 15V9L0.220588 1.6C-0.0294118 1.26667 -0.0669118 0.916667 0.108088 0.55C0.283088 0.183333 0.587255 0 1.02059 0H15.0206C15.4539 0 15.7581 0.183333 15.9331 0.55C16.1081 0.916667 16.0706 1.26667 15.8206 1.6L10.0206 9V15C10.0206 15.2833 9.92476 15.5208 9.73309 15.7125C9.54142 15.9042 9.30392 16 9.02059 16H7.02059ZM8.02059 8.3L12.9706 2H3.07059L8.02059 8.3Z" fill="#3C3394" />
                    </svg>
                    {hasActiveFilters && (
                      <span className='absolute -top-1 -right-1 w-1.5 h-1.5 bg-red-500 rounded-full block' />
                    )}
                  </span>
                </button>
              </div>
              {showFilterPanel && (
                <div ref={filterPanelRef} className='absolute right-0 top-full bg-white border border-gray-200 rounded-2xl shadow-lg p-2.5 mt-1 w-72 z-[9999]'>
                  {/* Header */}
                  <div className='flex items-center gap-2 mb-1'>
                    <svg width="12" height="12" viewBox="0 0 22 21" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M12.0124 11.7227C12.0722 11.08 12.3378 10.4706 12.7741 9.98828L19.9967 2H1.99967L9.22428 9.98828C9.72287 10.5395 9.99933 11.2567 9.99967 12V18.001L11.9987 19H11.9997V12L12.0124 11.7227ZM13.9997 19L13.9958 19.127C13.977 19.4236 13.8919 19.713 13.7467 19.9736C13.5809 20.2715 13.3413 20.5218 13.0514 20.7012C12.7615 20.8805 12.4301 20.9826 12.0895 20.998C11.7916 21.0115 11.4951 20.9584 11.2213 20.8428L11.1051 20.7891L9.10514 19.7891C8.77281 19.6229 8.49281 19.3678 8.29752 19.0518C8.12667 18.7752 8.02692 18.4616 8.00455 18.1387L7.99967 18V12C7.99944 11.7524 7.90699 11.5137 7.74088 11.3301L0.515292 3.34082V3.33984C0.256145 3.05271 0.085934 2.69642 0.0250576 2.31445C-0.0357573 1.93257 0.0145268 1.54089 0.171542 1.1875C0.328599 0.834121 0.585618 0.534043 0.909823 0.323242C1.23396 0.112564 1.6121 0.000188871 1.99869 0H20.0016L20.1462 0.00585938C20.4818 0.0309683 20.8063 0.140461 21.0895 0.325195C21.4131 0.536314 21.6693 0.836193 21.8258 1.18945C21.9823 1.54264 22.0332 1.93396 21.9723 2.31543C21.9113 2.6969 21.7409 3.05301 21.4821 3.33984L21.4811 3.34082L14.2585 11.3301H14.2575C14.0914 11.5137 13.9999 11.7525 13.9997 12V19Z" fill="#585880" />
                    </svg>
                    <span className='font-semibold text-[#10101D] text-xs flex-1'>Filter</span>
                    <button type='button' className='text-[#5C53C0] text-xs cursor-pointer hover:underline bg-transparent border-none p-0' onClick={clearAllFilters}>
                      Clear
                    </button>
                    <button type='button' className='bg-transparent border-none p-0 cursor-pointer' onClick={() => setShowFilterPanel(false)}>
                      <svg width="12" height="12" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path fillRule="evenodd" clipRule="evenodd" d="M13.7071 0.292893C14.0976 0.683417 14.0976 1.31658 13.7071 1.70711L1.70711 13.7071C1.31658 14.0976 0.683417 14.0976 0.292893 13.7071C-0.0976311 13.3166 -0.0976311 12.6834 0.292893 12.2929L12.2929 0.292893C12.6834 -0.0976311 13.3166 -0.0976311 13.7071 0.292893Z" fill="#3C3394" />
                        <path fillRule="evenodd" clipRule="evenodd" d="M0.292893 0.292893C0.683417 -0.0976311 1.31658 -0.0976311 1.70711 0.292893L13.7071 12.2929C14.0976 12.6834 14.0976 13.3166 13.7071 13.7071C13.3166 14.0976 12.6834 14.0976 12.2929 13.7071L0.292893 1.70711C-0.0976311 1.31658 -0.0976311 0.683417 0.292893 0.292893Z" fill="#3C3394" />
                      </svg>
                    </button>
                  </div>
                  <div className=' rounded-2xl p-2.5'>
                    <div className='text-[10px] text-[#10101D] font-medium mb-2'>
                      Use the Filters below to find a Specific Activity
                    </div>
                    <div className='flex flex-col gap-3'>
                      {/* Select User */}
                      <div className='rounded-[11px] p-[2px] bg-[#DEE4EE] [&:has(.ant-select-focused)]:bg-gradient-to-br [&:has(.ant-select-focused)]:from-[#DC7CEF] [&:has(.ant-select-focused)]:via-[#4495EB] [&:has(.ant-select-focused)]:to-[#66CCE5]'>
                        <div className='bg-white rounded-[9px] px-2 py-1'>
                          <div className='text-[10px] font-medium text-[#414167]'>Select User</div>
                          <Select
                            mode="multiple"
                            value={selectedUser}
                            onChange={setSelectedUser}
                            options={workspaceDetailsData?.members?.map(member => ({
                              value: member.user_id,
                              label: `${member.first_name} ${member.last_name}`
                            }))}
                            placeholder="Choose users"
                            showSearch
                            maxTagCount={0}
                            maxTagPlaceholder={renderMaxTagPlaceholder}
                            popupMatchSelectWidth={false}
                            suffixIcon={<ChevronDown size={16} className='text-[#3C3394]' />}
                            variant="borderless"
                            className='w-full [&_.ant-select-selector]:!px-0 [&_.ant-select-selection-item]:!bg-[#EAE8FF] [&_.ant-select-selection-item]:!text-[#3C3B69] [&_.ant-select-selection-item]:!rounded-full [&_.ant-select-selection-item]:!border-0 [&_.ant-select-selection-placeholder]:!text-[#414167] [&_.ant-select-arrow]:!top-auto [&_.ant-select-arrow]:!bottom-2 [&_.ant-select-arrow]:!translate-y-0 [&_.ant-select-arrow]:!text-[#3C3394]'

                            filterOption={(input, option) => (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
                          />
                        </div>
                      </div>
                      {/* Checkboxes */}
                      <label className='flex items-center gap-2 cursor-pointer'>
                        <input
                          type='checkbox'
                          checked={filesFilter === 'yes'}
                          onChange={e => setFilesFilter(e.target.checked ? 'yes' : 'all')}
                          className='w-3 h-3 rounded accent-[#3C3394] border-[#3C3394] cursor-pointer'
                        />
                        <span className='text-xs text-[#2E2E49] font-medium'>File Uploaded</span>
                      </label>
                      <label className='flex items-center gap-2 cursor-pointer'>
                        <input
                          type='checkbox'
                          checked={docsFilter === 'yes'}
                          onChange={e => setDocsFilter(e.target.checked ? 'yes' : 'all')}
                          className='w-3 h-3 rounded accent-[#3C3394] border-[#3C3394] cursor-pointer'
                        />
                        <span className='text-xs text-[#2E2E49] font-medium'>Document Generated</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div
            ref={scrollContainerRef}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onWheel={handleWheel}
            className="flex-1 overflow-y-auto py-3 px-3 bg-white pr-1"
          >
            {/* Pull Indicator */}
            <div
              className="w-full flex items-center justify-center overflow-hidden transition-all duration-200 ease-out"
              style={{ height: activityThreadLoading && activities.length > 0 ? '40px' : `${pullDistance}px`, opacity: pullDistance > 0 || (activityThreadLoading && activities.length > 0) ? 1 : 0 }}
            >
              <div className="flex items-center gap-2 text-xs text-[#5C53C0] font-medium bg-[#F3F1FF] px-3 py-1.5 rounded-full">
                {activityThreadLoading ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    Loading more...
                  </>
                ) : (
                  <>
                    {pullDistance > 40 ? 'Release to load' : 'Pull down for more'}
                  </>
                )}
              </div>
            </div>
            <div className="relative overflow-hidden">
              <div className="absolute left-[12px] top-6 bottom-2 w-[1px] bg-[#DEE4EE]"></div>
              {(() => {
                if (activityThreadLoading && activities.length === 0) {
                  return (
                    <div className="text-xs text-gray-400 text-center py-4">
                      <Spin size="small" className="mr-2" />
                    </div>
                  );
                }
                if (displayActivities.length === 0) {
                  return (
                    <div className="text-xs text-gray-400 text-center py-4">
                      {searchQuery || hasActiveFilters ? 'No matching activities found.' : 'No activity found.'}
                    </div>
                  );
                }
                return <>{displayActivities.map((activity) => {
                  const currentUserId = localStorage.getItem('user_id');
                  const isCurrentUser = activity.user?.id?.toString() === currentUserId;
                  const userId = activity.user?.id || 0;
                  const userColor = generateUserColor(userId);

                  return (
                    <ActivityItem
                      key={activity.id}
                      activity={activity}
                      isCurrentUser={isCurrentUser}
                      userColor={userColor}
                      onOpenModal={openModalWithDoc}
                      getEmbeddingStatus={getEmbeddingStatus}
                      onRetryEmbedding={handleRetryEmbedding}
                      downloadingDocId={downloadingDocId}
                      referencingDocId={referencingDocId}
                      onDownloadDoc={(doc, cid) => handleDownloadDocument(doc.file_url, cid, doc.file_name)}
                      onReferenceDoc={(act) => handleReferenceDocument(act)}
                      onOpenDoc={(doc, summary) => openModalWithDoc(doc, summary)}
                    />
                  );
                })}</>;
              })()}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

ActivityThread.propTypes = {
  onAddDocumentReference: PropTypes.func
};

export default ActivityThread;
