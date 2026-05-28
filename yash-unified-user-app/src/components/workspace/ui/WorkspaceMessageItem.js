import React from 'react'
import { Tooltip, Checkbox, Input } from 'antd'
import {
  Send,
  Download,
  File as FileIcon,
  FileText,
  ThumbsUp,
  ThumbsDown,
  Volume2,
  Square,
  VolumeX,
  Copy,
  X,
  Loader2
} from 'lucide-react'
import PropTypes from 'prop-types'
import MarkdownRenderer from '../../chats/components/utility/MarkdownRenderer'
import ReasoningSection from '../../chats/components/message/ReasoningSection'
import FollowUpQuestions from '../../chats/components/message/FollowUpQuestions'

const { TextArea } = Input

const calculateResponseTime = (idx, messages, timestamp) => {
  let prevUserMsgIdx = idx - 1
  while (prevUserMsgIdx >= 0 && messages[prevUserMsgIdx]?.sender !== 'user') {
    prevUserMsgIdx--
  }
  if (prevUserMsgIdx >= 0) {
    const prevUserMsg = messages[prevUserMsgIdx]
    const botTime = new Date(timestamp).getTime()
    const userTime = new Date(prevUserMsg.timestamp).getTime()
    return botTime - userTime
  }
  return null
}

const BotFilesSection = ({ files, messageId, handleFileDownload, formatFileSize }) => {
  if (!files || files.length === 0) return null
  if (files.length === 1) {
    return (
      <div className='max-w-[80%] mt-2'>
        <div className='flex items-center gap-2'>
          <div className='flex flex-1 items-center space-x-2 px-3 py-2 bg-blue-50 rounded-lg border border-blue-100 shadow-sm min-w-0'>
            <div className='flex items-center justify-center w-6 h-6 rounded-full bg-blue-200 flex-shrink-0'>
              <FileIcon className='text-blue-700 w-3 h-3' />
            </div>
            <div className='flex flex-col min-w-0 flex-1'>
              <span
                className='text-gray-800 font-medium truncate text-xs'
                title={files[0]?.file_name || files[0]?.file_url?.split('/').pop()?.split('?')[0] || 'file_1'}
              >
                {files[0]?.file_name || files[0]?.file_url?.split('/').pop()?.split('?')[0] || 'file_1'}
              </span>
              <span className='text-gray-500 text-xs'>
                {formatFileSize(files[0]?.file_size)}
              </span>
            </div>
            <button
              onClick={e => handleFileDownload(files[0], e)}
              className='flex items-center justify-center w-6 h-6 rounded-full hover:text-blue-700 hover:bg-blue-300 text-blue-700 transition'
              title='Download File'
            >
              <Download className='w-4 h-4' />
            </button>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className='max-w-[80%] mt-2'>
      <div
        className='grid gap-2'
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}
      >
        {files.map((f, fileIdx) => {
          const fileName = f?.file_name || f?.file_url?.split('/').pop()?.split('?')[0]
          return (
            <div key={`${messageId}-file-${fileIdx}`} className='flex items-center gap-2'>
              <div className='flex flex-1 items-center space-x-2 px-3 py-2 bg-blue-50 rounded-lg border border-blue-100 shadow-sm min-w-0'>
                <div className='flex items-center justify-center w-6 h-6 rounded-full bg-blue-200 flex-shrink-0'>
                  <FileIcon className='text-blue-700 w-3 h-3' />
                </div>
                <div className='flex flex-col min-w-0 flex-1'>
                  <span className='text-gray-800 font-medium truncate text-xs' title={fileName}>
                    {fileName}
                  </span>
                  <span className='text-gray-500 text-xs'>
                    {formatFileSize(f?.file_size)}
                  </span>
                </div>
                <button
                  onClick={e => handleFileDownload(f, e)}
                  className='flex items-center justify-center w-6 h-6 rounded-full hover:text-blue-700 hover:bg-blue-300 text-blue-700 transition'
                  title='Download File'
                >
                  <Download className='w-4 h-4' />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

BotFilesSection.propTypes = {
  files: PropTypes.array.isRequired,
  messageId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  handleFileDownload: PropTypes.func.isRequired,
  formatFileSize: PropTypes.func.isRequired
};

const UserFilesSection = ({ files }) => {
  if (!files || files.length === 0) return null

  const uploadedFiles = files.filter(f => {
    const origin = f.doc_origin || f.extra_metadata?.doc_origin
    return !origin || origin === 'upload'
  })
  const refFiles = files.filter(f => {
    const origin = f.doc_origin || f.extra_metadata?.doc_origin
    return origin === 'ref'
  })

  const renderGroup = (list, label, chipBg, chipBorder, chipText, iconColor) => {
    if (list.length === 0) return null
    return (
      <div className="flex flex-col gap-1">
        <span className={`text-[10px] font-semibold ${chipText} opacity-70`}>{label}</span>
        <div className="flex flex-wrap gap-1">
          {list.map((file, fileIdx) => (
            <div
              key={file.file_name || file.filename || file.name || `file-${fileIdx}`}
              className={`flex items-center gap-1 ${chipBg} border ${chipBorder} px-2 py-1 rounded-lg text-[11px] font-medium ${chipText}`}
            >
              <FileText size={10} className={iconColor} />
              <span className="max-w-[130px] truncate">
                {file.file_name || file.filename || file.name || 'Unknown File'}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="mt-1.5 flex flex-col gap-2">
      {renderGroup(uploadedFiles, 'Uploaded', 'bg-blue-50', 'border-blue-200', 'text-blue-700', 'text-blue-500')}
      {renderGroup(refFiles, 'Referenced', 'bg-[#F0EEFF]', 'border-[#D5CFFF]', 'text-[#4A3B8C]', 'text-[#7C3AED]')}
    </div>
  )
}

UserFilesSection.propTypes = {
  files: PropTypes.array.isRequired
};

const FeedbackForm = ({
  messageId,
  feedbackText,
  selectedOptions,
  feedbackOptions,
  handleFeedbackCancel,
  handleFeedbackSubmit,
  updateFeedbackText,
  handleOptionChange,
  isFeedbackSubmitting
}) => (
  <div
    className='w-full max-w-md bg-gray-50 border border-gray-200 rounded-xl p-4 mt-2 shadow-sm'
    data-feedback-form={messageId}
  >
    <div className='flex items-start justify-between mb-3'>
      <div>
        <h4 className='text-sm font-medium text-gray-800 mb-1'>Help us improve</h4>
        <p className='text-xs text-gray-600'>What was the issue with this response?</p>
      </div>
      <button onClick={() => handleFeedbackCancel(messageId)} className='text-gray-400 hover:text-gray-600 transition-colors'>
        <X className='h-4 w-4' />
      </button>
    </div>
    <div className='mb-4'>
      <div className='grid grid-cols-1 gap-2'>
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
        <button onClick={() => handleFeedbackCancel(messageId)} className='px-3 py-1.5 text-xs text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors'>Cancel</button>
        <button
          onClick={() => handleFeedbackSubmit(messageId)}
          disabled={
            isFeedbackSubmitting[messageId] ||
            (!feedbackText.trim() &&
              selectedOptions.length === 0)
          }
          className='px-3 py-1.5 text-xs text-white bg-[#005BA1] rounded-lg hover:bg-[#004A87] disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center space-x-1'
        >
          {isFeedbackSubmitting?.[messageId] ? (
            <Loader2 className="animate-spin h-3 w-3" />
          ) : (
            <Send className='h-3 w-3' />
          )}
          <span>{isFeedbackSubmitting?.[messageId] ? 'Submitting...' : 'Submit'}</span>
        </button>
      </div>
    </div>
  </div>
)

FeedbackForm.propTypes = {
  messageId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  feedbackText: PropTypes.string.isRequired,
  selectedOptions: PropTypes.array.isRequired,
  feedbackOptions: PropTypes.array.isRequired,
  handleFeedbackCancel: PropTypes.func.isRequired,
  handleFeedbackSubmit: PropTypes.func.isRequired,
  updateFeedbackText: PropTypes.func.isRequired,
  handleOptionChange: PropTypes.func.isRequired,
  isFeedbackSubmitting: PropTypes.object
};

const SpeechButton = ({ speech, messageId, text, safeSpeechToggle, safeSpeechStop }) => {
  if (!speech?.isSupported) {
    return (
      <Tooltip title='Text-to-speech not supported' placement="top" mouseEnterDelay={0.3}>
        <button className='p-1 rounded-full cursor-not-allowed' disabled>
          <VolumeX className='h-4 w-4 text-gray-300' />
        </button>
      </Tooltip>
    );
  }
  const isSpeakingThis = speech?.isSpeaking && speech?.currentSpeakingId === messageId;
  return (
    <Tooltip
      title={isSpeakingThis ? 'Stop speaking' : 'Read aloud'}
      placement="top"
      mouseEnterDelay={0.3}
    >
      <div className='relative'>
        {isSpeakingThis ? (
          <button
            className='p-1 rounded-full hover:bg-gray-100 transition-colors'
            onClick={safeSpeechStop}
          >
            <Square className='h-4 w-4 text-blue-600 hover:text-blue-800 transition-colors' />
          </button>
        ) : (
          <button
            className='p-1 rounded-full hover:bg-gray-100 transition-colors group'
            onClick={() => safeSpeechToggle(text, messageId)}
          >
            <Volume2 className='h-4 w-4 text-gray-400 group-hover:text-blue-600 transition-colors' />
          </button>
        )}
      </div>
    </Tooltip>
  );
};

SpeechButton.propTypes = {
  speech: PropTypes.object,
  messageId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  text: PropTypes.string,
  safeSpeechToggle: PropTypes.func,
  safeSpeechStop: PropTypes.func
};

const WorkspaceMessageItem = ({
  msg,
  idx,
  messages,
  currentActiveWorkspaceAgent,
  NiaMascot_face,
  localVotes,
  feedbackState,
  speech,
  handleFileDownload,
  handleVote,
  handleThumbsDown,
  handleFeedbackCancel,
  handleFeedbackSubmit,
  updateFeedbackText,
  handleOptionChange,
  safeSpeechToggle,
  safeSpeechStop,
  copyToClipboard,
  formatFileSize,
  safeFormatTimestamp,
  formatTimestamp,
  formatResponseTime,
  SHOW_RESPONSE_METRICS,
  setInput,
  isFeedbackSubmitting
}) => {
  const messageId = msg?.id
  const sender = msg?.sender || 'unknown'
  const text = msg?.text || ''
  const timestamp = msg?.timestamp
  const vote = msg?.vote
  const files = Array.isArray(msg?.files) ? msg.files : []
  const reasonings = Array.isArray(msg?.reasonings) ? msg.reasonings : []
  const followUpQuestions = Array.isArray(msg?.followUpQuestions) ? msg.followUpQuestions : []

  const isBotMessage = sender === 'bot' || sender === 'assistant'

  // Calculate response time for bot messages
  let responseTime = null
  if (isBotMessage && idx > 0) {
    responseTime = calculateResponseTime(idx, messages, timestamp)
  }

  const showResponseMetrics = SHOW_RESPONSE_METRICS && isBotMessage && responseTime !== null

  // Pre-defined feedback options
  const feedbackOptions = [
    'Not factually correct',
    "Didn't follow instructions",
    'Offensive/Unsafe',
    'Wrong language',
    'Poorly formatted',
    'Generic/Bland'
  ]

  const effectiveVote = localVotes?.[messageId] ?? vote
  const showFeedbackForm = feedbackState?.[messageId]?.showForm || false
  const feedbackText = feedbackState?.[messageId]?.feedback || ''
  const selectedOptions = feedbackState?.[messageId]?.selectedOptions || []

  return (
    <div
      key={messageId}
      className={`flex w-full ${sender === 'user' ? 'justify-end' : 'justify-start'}`}
    >
      {/* Bot Avatar */}
      {sender === 'bot' && (
        <Tooltip
          title="NIA"
          placement="right"
          mouseEnterDelay={0.3}
          rootClassName="nia-tooltip"
        >
          <img
            src={NiaMascot_face}
            alt='Bot'
            className='w-8 h-8 rounded-full flex-shrink-0 mt-0 mr-2 cursor-pointer'
            onError={e => {
              e.target.style.display = 'none'
            }}
          />
        </Tooltip>
      )}

      <div
        className={`flex flex-col space-y-1 max-w-[80%] ${sender === 'user' ? 'items-end' : 'items-start'}`}
      >
        {/* LLM Reasoning/Thinking Process - Show above bot message */}
        {sender === 'bot' && reasonings && reasonings.length > 0 && (
          <ReasoningSection reasonings={reasonings} />
        )}

        {/* Message Bubble */}
        <div
          className={`px-3 py-2 max-w-[100%] text-sm rounded-2xl break-normal whitespace-pre-wrap leading-relaxed ${sender === 'bot'
            ? 'bg-white text-gray-800'
            : 'bg-[#EAE8FF] text-[#26215B]'
            }`}
        >
          {sender === 'bot' && text && (
            <div className='prose prose-sm max-w-none'>
              <MarkdownRenderer text={text} />
            </div>
          )}
          {sender === 'bot' && !text && (
            <span className='text-gray-600'>No content available</span>
          )}
          {sender !== 'bot' && (
            <span>{text || 'Empty message'}</span>
          )}
        </div>

        {/* Bot Files */}
        {sender === 'bot' && (
          <BotFilesSection
            files={files}
            messageId={messageId}
            handleFileDownload={handleFileDownload}
            formatFileSize={formatFileSize}
          />
        )}

        {/* User Referenced Documents */}
        {sender === 'user' && (
          <UserFilesSection files={files} />
        )}

        {/* Follow-up Questions */}
        {sender === 'bot' && followUpQuestions && followUpQuestions.length > 0 && (
          <FollowUpQuestions
            sender={sender}
            followUpQuestions={followUpQuestions}
            onQuestionClick={(question) => {
              if (setInput) setInput(question)
            }}
          />
        )}

        {/* Timestamp and Response Time */}
        <div className='flex flex-row'>
          <div
            className={`text-[10px] text-[#717196] ${sender === 'user' ? 'text-right' : 'text-left'}`}
          >
            {safeFormatTimestamp(timestamp, formatTimestamp)}
          </div>
          {showResponseMetrics && (
            <span className='ml-2 text-[10px] text-[#717196]'>
              • Response time:{' '}
              {formatResponseTime(responseTime)}
            </span>
          )}
        </div>

        {/* Bot Action Buttons */}
        {sender === 'bot' && text && (
          <div className='flex items-center space-x-3 px-1'>
            {/* Thumbs Up */}
            <Tooltip title="Good response" placement="top" mouseEnterDelay={0.3}>
              <button
                className={`p-1 rounded-full transition-colors group hover:bg-gray-100 ${effectiveVote === 'up' ? 'cursor-not-allowed opacity-60' : ''}`}
                onClick={() => {
                  if (effectiveVote === 'up') return;
                  if (feedbackState?.[messageId]?.showForm) handleFeedbackCancel?.(messageId);
                  handleVote?.(messageId, 'up');
                }}
                disabled={effectiveVote === 'up'}
              >
                <ThumbsUp
                  className={`h-4 w-4 transform transition-all duration-200 
                  ${effectiveVote === 'up' ? 'text-blue-600 scale-110' : 'text-gray-400 group-hover:text-blue-600 group-hover:scale-110'}`}
                />
              </button>
            </Tooltip>

            {/* Thumbs Down */}
            <Tooltip title="Bad response" placement="top" mouseEnterDelay={0.3}>
              <button

                className={`p-1 rounded-full transition-colors group hover:bg-gray-100 ${effectiveVote === 'down' ? 'opacity-50 cursor-not-allowed' : ''}`}
                onClick={() => {
                  if (effectiveVote !== 'down') {
                    handleThumbsDown(messageId)
                  }
                }}
                disabled={effectiveVote === 'down'}
              >
                <ThumbsDown
                  className={`h-4 w-4 transform transition-all duration-200
                  ${effectiveVote === 'down' ? 'text-red-600 scale-110' : 'text-gray-400 group-hover:text-red-600 group-hover:scale-110'}`}
                />
              </button>
            </Tooltip>

            {/* Speech Button */}
            <SpeechButton
              speech={speech}
              messageId={messageId}
              text={text}
              safeSpeechToggle={safeSpeechToggle}
              safeSpeechStop={safeSpeechStop}
            />

            {/* Copy Button */}
            <Tooltip title="Copy" placement="top" mouseEnterDelay={0.3}>
              <button
                className='p-1 rounded-full hover:bg-gray-100 transition-colors group'
                onClick={() => copyToClipboard(text)}
              >
                <Copy className='h-4 w-4 text-gray-400 group-hover:text-gray-600 transition-colors' />
              </button>
            </Tooltip>
          </div>
        )}

        {/* Inline Feedback Form */}
        {sender === 'bot' && showFeedbackForm && (
          <FeedbackForm
            messageId={messageId}
            feedbackText={feedbackText}
            selectedOptions={selectedOptions}
            feedbackOptions={feedbackOptions}
            handleFeedbackCancel={handleFeedbackCancel}
            handleFeedbackSubmit={handleFeedbackSubmit}
            updateFeedbackText={updateFeedbackText}
            handleOptionChange={handleOptionChange}
            isFeedbackSubmitting={isFeedbackSubmitting}
          />
        )}
      </div>
      {sender === 'user' && <div className='w-8 ml-3 flex-shrink-0'></div>}
    </div>
  )
}

WorkspaceMessageItem.propTypes = {
  msg: PropTypes.object.isRequired,
  idx: PropTypes.number.isRequired,
  messages: PropTypes.array.isRequired,
  currentActiveWorkspaceAgent: PropTypes.object,
  NiaMascot_face: PropTypes.string,
  localVotes: PropTypes.object,
  feedbackState: PropTypes.object,
  speech: PropTypes.object,
  handleFileDownload: PropTypes.func,
  handleVote: PropTypes.func,
  handleThumbsDown: PropTypes.func,
  handleFeedbackCancel: PropTypes.func,
  handleFeedbackSubmit: PropTypes.func,
  updateFeedbackText: PropTypes.func,
  handleOptionChange: PropTypes.func,
  safeSpeechToggle: PropTypes.func,
  safeSpeechStop: PropTypes.func,
  copyToClipboard: PropTypes.func,
  formatFileSize: PropTypes.func,
  safeFormatTimestamp: PropTypes.func,
  formatTimestamp: PropTypes.func,
  formatResponseTime: PropTypes.func,
  SHOW_RESPONSE_METRICS: PropTypes.bool,
  setInput: PropTypes.func,
  isFeedbackSubmitting: PropTypes.object
}

export default WorkspaceMessageItem
