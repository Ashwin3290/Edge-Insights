import React, { useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useSelector, useDispatch } from 'react-redux';
import { setHighlightedAttachment } from '../../../../redux/features/chat/chatSlice';
import { Tooltip, Checkbox, Input } from 'antd';
import * as Icons from 'lucide-react';
import MarkdownRenderer from '../utility/MarkdownRenderer';
import FollowUpQuestions from './FollowUpQuestions';
import ReasoningSection from './ReasoningSection';
import AgentSelector from '../input/AgentSelector';
import HtmlPreviewDirect from './HtmlPreviewDirect';

const { TextArea } = Input;

function renderSpeechButton({ speech, messageId, safeSpeechStop, safeSpeechToggle, text }) {
  if (!speech?.isSupported) return null;
  const isSpeakingThis = speech?.isSpeaking && speech?.currentSpeakingId === messageId;
  const tooltipTitle = isSpeakingThis ? 'Stop speaking' : 'Read aloud';
  return (
    <Tooltip title={tooltipTitle} placement="top" mouseEnterDelay={0.3}>
      <div className='relative'>
        {isSpeakingThis ? (
          <button className='p-1 rounded-full hover:bg-gray-100 transition-colors' onClick={safeSpeechStop}>
            <Icons.Square className='h-4 w-4 text-blue-600 hover:text-blue-800 transition-colors' />
          </button>
        ) : (
          <button className='p-1 rounded-full hover:bg-gray-100 transition-colors group' onClick={() => safeSpeechToggle(text, messageId)}>
            <Icons.Volume2 className='h-4 w-4 text-gray-400 group-hover:text-blue-600 transition-colors' />
          </button>
        )}
      </div>
    </Tooltip>
  );
}

const FileList = ({ files, sender, handleFileClick, handleFileDownload, formatFileSize, getGridColumns, messageId }) => {
  if (!files || files.length === 0) return null;

  return (
    <div className='max-w-md'>
      {files.length === 1 ? (
        <div
          data-attachment-id={files[0]?.id || files[0]?.attachment_id}
          className='flex items-center space-x-2 px-3 py-2 bg-blue-50 rounded-lg border border-blue-100 shadow-sm min-w-0 w-full text-left cursor-pointer hover:bg-blue-100 transition-colors'
          onClick={sender === 'user' ? () => handleFileClick(files[0]?.file_url || files[0]) : undefined}
          onKeyDown={sender === 'user' ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleFileClick(files[0]?.file_url || files[0]);
            }
          } : undefined}
          role={sender === 'user' ? 'button' : undefined}
          tabIndex={sender === 'user' ? 0 : undefined}
        >
          <div className='flex items-center justify-center w-6 h-6 rounded-full bg-blue-200 flex-shrink-0'>
            <Icons.File className='text-blue-700 w-3 h-3' />
          </div>
          <div className='flex flex-col min-w-0 flex-1'>
            <span className='text-gray-800 font-medium truncate text-xs' title={files[0]?.file_name || files[0]?.filename}>
              {files[0]?.file_name || files[0]?.filename}
            </span>
            <span className='text-gray-500 text-xs'>{formatFileSize(files[0]?.size || files[0]?.file_size)}</span>
          </div>
          {sender === 'bot' && (
            <button
              onClick={e => { e.stopPropagation(); handleFileDownload(files[0], e); }}
              className='flex items-center justify-center w-6 h-6 rounded-full hover:text-blue-700 hover:bg-blue-300 text-blue-700 transition'
              title='Download File'
            >
              <Icons.Download className='w-4 h-4' />
            </button>
          )}
        </div>
      ) : (
        <div className='grid gap-3' style={{ gridTemplateColumns: getGridColumns(files.length) }}>
          {files.map((file, fIdx) => (
            <div
              key={file?.file_url || file?.file_name || `${messageId}-file-${fIdx}`}
              data-attachment-id={file?.id || file?.attachment_id}
              className='flex items-center space-x-2 px-3 py-2 bg-blue-50 rounded-lg border border-blue-100 shadow-sm min-w-0 w-full text-left cursor-pointer hover:bg-blue-100 transition-colors'
              onClick={sender === 'user' ? () => handleFileClick(file?.file_url || file) : undefined}
              onKeyDown={sender === 'user' ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleFileClick(file?.file_url || file);
                }
              } : undefined}
              role={sender === 'user' ? 'button' : undefined}
              tabIndex={sender === 'user' ? 0 : undefined}
            >
              <div className='flex items-center justify-center w-6 h-6 rounded-full bg-blue-200 flex-shrink-0'>
                <Icons.File className='text-blue-700 w-3 h-3' />
              </div>
              <div className='flex flex-col min-w-0 flex-1'>
                <span className='text-gray-800 font-medium truncate text-xs' title={file?.file_name || file?.filename}>
                  {file?.file_name || file?.filename}
                </span>
                <span className='text-gray-500 text-xs'>{formatFileSize(file?.size || file?.file_size)}</span>
              </div>
              {sender === 'bot' && (
                <button
                  onClick={e => { e.stopPropagation(); handleFileDownload(file, e); }}
                  className='flex items-center justify-center w-6 h-6 rounded-full hover:text-blue-700 hover:bg-blue-300 text-blue-700 transition'
                  title='Download File'
                >
                  <Icons.Download className='w-4 h-4' />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

FileList.propTypes = {
  files: PropTypes.array,
  sender: PropTypes.string,
  handleFileClick: PropTypes.func,
  handleFileDownload: PropTypes.func,
  formatFileSize: PropTypes.func,
  getGridColumns: PropTypes.func,
  messageId: PropTypes.string
};

const FeedbackForm = ({
  messageId,
  showFeedbackForm,
  handleFeedbackCancel,
  feedbackOptions,
  selectedOptions,
  handleOptionChange,
  feedbackText,
  updateFeedbackText,
  handleFeedbackSubmit,
  isFeedbackSubmitting
}) => {
  if (!showFeedbackForm) return null;
  return (
    <div className='w-full max-w-md bg-gray-50 border border-gray-200 rounded-xl p-4 mt-2 shadow-sm'>
      <div className='flex items-start justify-between mb-3'>
        <div>
          <h4 className='text-sm font-medium text-gray-800 mb-1'>Help us improve</h4>
          <p className='text-xs text-gray-600'>What was the issue with this response?</p>
        </div>
        <button onClick={() => handleFeedbackCancel(messageId)} className='text-gray-400 hover:text-gray-600 transition-colors'>
          <Icons.X className='h-4 w-4' />
        </button>
      </div>
      <div className='mb-4 grid grid-cols-1 gap-2'>
        {feedbackOptions.map(option => (
          <Checkbox
            key={option}
            checked={selectedOptions.includes(option)}
            onChange={e => handleOptionChange(messageId, option, e.target.checked)}
            className='text-sm'
          >
            <span className='text-gray-700 text-sm'>{option}</span>
          </Checkbox>
        ))}
      </div>
      <div className='mb-3'>
        <label htmlFor={`feedback-text-${messageId}`} className='block text-xs text-gray-600 mb-2'>Other (optional)</label>
        <TextArea
          id={`feedback-text-${messageId}`}
          placeholder='Tell us what else went wrong...'
          value={feedbackText}
          onChange={e => updateFeedbackText(messageId, e.target.value)}
          rows={3}
          maxLength={500}
          style={{ resize: 'none', fontSize: '13px' }}
        />
      </div>
      <div className='flex items-center justify-between'>
        <span className='text-xs text-gray-500'>{feedbackText.length}/500</span>
        <div className='flex space-x-2'>
          <button onClick={() => handleFeedbackCancel(messageId)} className='px-3 py-1.5 text-xs text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50'>Cancel</button>
          <button
            onClick={() => handleFeedbackSubmit(messageId)}
            disabled={
              isFeedbackSubmitting[messageId] ||
              (!feedbackText.trim() &&
                selectedOptions.length === 0)
            }
            className='px-3 py-1.5 text-xs text-white bg-[#005BA1] rounded-lg hover:bg-[#004A87] disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center space-x-1'
          >
            {isFeedbackSubmitting[messageId] ? (
              <Icons.Loader2 className="animate-spin h-3 w-3" />
            ) : (
              <Icons.Send className='h-3 w-3' />
            )}
            <span>{isFeedbackSubmitting[messageId] ? 'Submitting...' : 'Submit'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

FeedbackForm.propTypes = {
  messageId: PropTypes.string,
  showFeedbackForm: PropTypes.bool,
  handleFeedbackCancel: PropTypes.func,
  feedbackOptions: PropTypes.array,
  selectedOptions: PropTypes.array,
  handleOptionChange: PropTypes.func,
  feedbackText: PropTypes.string,
  updateFeedbackText: PropTypes.func,
  handleFeedbackSubmit: PropTypes.func,
  isFeedbackSubmitting: PropTypes.object
};

const MessageItem = ({
  msg,
  idx,
  currentActiveAgent,
  agentClickHandler,
  extractMainFunction,
  setInput,
  onRemoveFile,
  onRemoveUploadingFile,
  handleFileClick,
  handleFileDownload,
  handleVote,
  handleThumbsDown,
  handleFeedbackCancel,
  handleFeedbackSubmit,
  handleOptionChange,
  updateFeedbackText,
  safeSpeechToggle,
  safeSpeechStop,
  safeCopyToClipboard,
  copyToClipboard,
  feedbackState,
  localVotes,
  htmlPresignedUrls,
  setHtmlPresignedUrls,
  htmlPreviewLoading,
  setHtmlPreviewLoading,
  getPresignedUrl,
  speech,
  feedbackOptions,
  getGridColumns,
  formatFileSize,
  safeFormatTimestamp,
  formatTimestamp,
  calculateResponseTime,
  formatResponseTime,
  SHOW_RESPONSE_METRICS,
  messages,
  NiaMascot_face,
  isFeedbackSubmitting
}) => {
  const dispatch = useDispatch();
  const highlightedAttachmentId = useSelector(s => s.chat.highlightedAttachmentId);
  const rootRef = useRef(null);

  const messageId = msg?.id;
  const sender = msg?.sender || 'unknown';
  const text = msg?.text || '';
  const files = Array.isArray(msg?.files) ? msg.files : [];

  useEffect(() => {
    if (!highlightedAttachmentId) return;
    const match = files.find(f => (f?.id || f?.attachment_id) === highlightedAttachmentId);
    if (!match) return;
    const el = rootRef.current?.querySelector(`[data-attachment-id="${highlightedAttachmentId}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('attachment-highlight');
    let iterations = 0;
    const onIteration = () => {
      iterations++;
      if (iterations >= 3) {
        el.removeEventListener('animationiteration', onIteration);
        el.classList.remove('attachment-highlight');
        dispatch(setHighlightedAttachment(null));
      }
    };
    el.addEventListener('animationiteration', onIteration);
  }, [highlightedAttachmentId]);
  const timestamp = msg?.timestamp;
  const vote = msg?.vote;
  const effectiveVote = localVotes[messageId] ?? vote;
  const feedback = feedbackState[messageId] || {};
  const showFeedbackForm = feedback.showForm || false;
  const feedbackText = feedback.feedback || '';
  const selectedOptions = feedback.selectedOptions || [];
  const suggestedAgents = msg?.suggestedAgents || [];
  const followUpQuestions = msg?.followUpQuestions || [];
  const reasonings = msg?.reasonings || [];

  const responseTime = calculateResponseTime(messages, idx, sender, timestamp);

  const botTextContent = text ? (
    <div className='prose prose-sm max-w-none'>
      <MarkdownRenderer text={text} />
    </div>
  ) : (
    <span className='text-gray-600'>No content available</span>
  )

  return (
    <div
      key={messageId}
      ref={rootRef}
      data-message-id={messageId}
      className={`flex w-full ${sender === 'user' ? 'justify-end' : 'justify-start'}`}
    >
      {/* Bot Avatar */}
      {sender === 'bot' && (
        <Tooltip title="NIA" placement="right" mouseEnterDelay={0.3} rootClassName="nia-tooltip">
          <img
            src={NiaMascot_face}
            alt="Bot"
            className="w-6 h-6 sm:w-8 sm:h-8 rounded-full flex-shrink-0 mt-0 mr-1 sm:mr-2 cursor-pointer"
            onError={e => {
              e.target.style.display = 'none';
              console.warn('Failed to load bot avatar');
            }}
          />
        </Tooltip>
      )}

      <div
        className={`flex flex-col space-y-1 max-w-[98%] sm:max-w-[85%] md:max-w-[80%] ${sender === 'user' ? 'items-end' : 'items-start'}`}
      >
        {/* Reasoning Section */}
        {sender === 'bot' && reasonings.length > 0 && <ReasoningSection reasonings={reasonings} />}

        {/* Message Bubble */}
        <div
          className={`px-3 sm:px-3 py-1.5 sm:py-2 max-w-[100%] text-xs sm:text-sm rounded-2xl break-normal whitespace-pre-wrap leading-relaxed ${sender === 'bot' ? 'bg-white text-gray-800' : 'bg-[#EAE8FF] text-[#26215B]'}`}
        >
          {sender === 'bot' ? botTextContent : <span>{text || 'Empty message'}</span>}
        </div>

        {/* Agent Selector */}
        <AgentSelector
          sender="bot"
          suggestedAgents={suggestedAgents}
          currentActiveAgent={currentActiveAgent}
          agentClickHandler={agentClickHandler}
          extractMainFunction={extractMainFunction}
        />

        {/* Follow-up Questions */}
        <FollowUpQuestions
          sender="bot"
          followUpQuestions={followUpQuestions}
          onQuestionClick={setInput}
        />

        {/* Message Files */}
        {((sender === 'user' && files.length > 0) || (sender === 'bot' && files.length > 0)) && (
          <FileList
            files={files}
            sender={sender}
            handleFileClick={handleFileClick}
            handleFileDownload={handleFileDownload}
            formatFileSize={formatFileSize}
            getGridColumns={getGridColumns}
            messageId={messageId}
          />
        )}

        {/* HTML File Preview */}
        {sender === 'bot' && files.length > 0 && (
          <div className="flex flex-col gap-4 w-full">
            {files
              .filter(f => f?.file_name?.toLowerCase().endsWith('.html'))
              .map((file) => (
                <HtmlPreviewDirect
                  key={file?.file_url || file?.file_name}
                  fileUrl={file?.file_url}
                  fileName={file?.file_name}
                  htmlPresignedUrls={htmlPresignedUrls}
                  setHtmlPresignedUrls={setHtmlPresignedUrls}
                  htmlPreviewLoading={htmlPreviewLoading}
                  setHtmlPreviewLoading={setHtmlPreviewLoading}
                  getPresignedUrl={getPresignedUrl}
                />
              ))}
          </div>
        )}

        {/* Timestamp */}
        <div className='flex flex-row'>
          <div className={`text-[10px] text-[#717196] ${sender === 'user' ? 'text-right' : 'text-left'}`}>
            {safeFormatTimestamp(timestamp, formatTimestamp)}
          </div>
          {SHOW_RESPONSE_METRICS && sender === 'bot' && responseTime != null && (
            <span className='ml-2 text-[10px] text-[#717196]'>
              • Response time: {formatResponseTime(responseTime)}
            </span>
          )}
        </div>

        {/* Bot Action Buttons */}
        {sender === 'bot' && text && (
          <div className='flex items-center space-x-3 px-1'>
            <Tooltip title="Good response" placement="top" mouseEnterDelay={0.3}>
              <button
                className={`p-1 rounded-full transition-colors group hover:bg-gray-100 ${effectiveVote === 'up' ? 'cursor-not-allowed opacity-60' : ''}`}
                onClick={() => {
                  if (effectiveVote !== 'up') {
                    if (showFeedbackForm) handleFeedbackCancel(messageId);
                    handleVote(messageId, 'up');
                  }
                }}
                disabled={effectiveVote === 'up'}
              >
                <Icons.ThumbsUp className={`h-4 w-4 transform transition-all duration-200 ${effectiveVote === 'up' ? 'text-blue-600 scale-110' : 'text-gray-400 group-hover:text-blue-600 group-hover:scale-110'}`} />
              </button>
            </Tooltip>

            <Tooltip title="Bad response" placement="top" mouseEnterDelay={0.3}>
              <button
                className={`p-1 rounded-full transition-colors group hover:bg-gray-100 ${effectiveVote === 'down' ? 'opacity-50 cursor-not-allowed' : ''}`}
                onClick={() => {
                  if (effectiveVote !== 'down') {
                    handleThumbsDown(messageId)
                  }
                }}
                disabled={effectiveVote === 'down'}>
                <Icons.ThumbsDown className={`h-4 w-4 transform transition-all duration-200 ${effectiveVote === 'down' ? 'text-red-600 scale-110' : 'text-gray-400 group-hover:text-red-600 group-hover:scale-110'}`} />
              </button>
            </Tooltip>

            {renderSpeechButton({ speech, messageId, safeSpeechStop, safeSpeechToggle, text })}

            <Tooltip title="Copy" placement="top" mouseEnterDelay={0.3}>
              <button className='p-1 rounded-full hover:bg-gray-100 transition-colors group' onClick={() => safeCopyToClipboard(text)}>
                <Icons.Copy className='h-4 w-4 text-gray-400 group-hover:text-gray-600 transition-colors' />
              </button>
            </Tooltip>

          </div>
        )}

        <FeedbackForm
          messageId={messageId}
          showFeedbackForm={showFeedbackForm}
          handleFeedbackCancel={handleFeedbackCancel}
          feedbackOptions={feedbackOptions}
          selectedOptions={selectedOptions}
          handleOptionChange={handleOptionChange}
          feedbackText={feedbackText}
          updateFeedbackText={updateFeedbackText}
          handleFeedbackSubmit={handleFeedbackSubmit}
          isFeedbackSubmitting={isFeedbackSubmitting}
        />
      </div>

      {sender === 'user' && <div className='hidden sm:block w-8 ml-0 flex-shrink-0'></div>}
    </div>
  );
};

MessageItem.propTypes = {
  msg: PropTypes.object.isRequired,
  idx: PropTypes.number.isRequired,
  currentActiveAgent: PropTypes.object,
  agentClickHandler: PropTypes.func,
  extractMainFunction: PropTypes.func,
  setInput: PropTypes.func,
  onRemoveFile: PropTypes.func,
  onRemoveUploadingFile: PropTypes.func,
  handleFileClick: PropTypes.func,
  handleFileDownload: PropTypes.func,
  handleVote: PropTypes.func,
  handleThumbsDown: PropTypes.func,
  handleFeedbackCancel: PropTypes.func,
  handleFeedbackSubmit: PropTypes.func,
  handleOptionChange: PropTypes.func,
  updateFeedbackText: PropTypes.func,
  safeSpeechToggle: PropTypes.func,
  safeSpeechStop: PropTypes.func,
  safeCopyToClipboard: PropTypes.func,
  copyToClipboard: PropTypes.func,
  feedbackState: PropTypes.object,
  localVotes: PropTypes.object,
  htmlPresignedUrls: PropTypes.object,
  setHtmlPresignedUrls: PropTypes.func,
  htmlPreviewLoading: PropTypes.object,
  setHtmlPreviewLoading: PropTypes.func,
  getPresignedUrl: PropTypes.func,
  speech: PropTypes.object,
  feedbackOptions: PropTypes.array,
  getGridColumns: PropTypes.func,
  formatFileSize: PropTypes.func,
  safeFormatTimestamp: PropTypes.func,
  formatTimestamp: PropTypes.func,
  calculateResponseTime: PropTypes.func,
  formatResponseTime: PropTypes.func,
  SHOW_RESPONSE_METRICS: PropTypes.bool,
  messages: PropTypes.array,
  NiaMascot_face: PropTypes.string,
  isFeedbackSubmitting: PropTypes.object
};

export default MessageItem;
