import React, { useState, useEffect } from "react";
import PropTypes from "prop-types";
import { Input } from "antd";

const { TextArea } = Input;

const PromptTextArea = ({
  currentActiveAgent,
  promptTemplate,
  promptVariables,
  onInputChange,
  handleKeyPress,
  loading,
  speechToText,
  isHomeState,
}) => {
  const [textareaValue, setTextareaValue] = useState("");

  useEffect(() => {
    if (currentActiveAgent?.prompt) {
      setTextareaValue(currentActiveAgent?.prompt);
    } else if (isHomeState && promptTemplate?.length) {
      // Only pre-fill template if isHomeState is true
      let preFilled = promptTemplate[0];
      promptVariables?.forEach((v) => {
        preFilled = preFilled.replaceAll(`{{${v}}}`, `__${v}__`);
      });
      setTextareaValue(preFilled);
    } else {
      // Otherwise leave empty
      setTextareaValue("");
    }
  }, [currentActiveAgent, promptTemplate, promptVariables, isHomeState]);

  const handleChange = (e) => {
    setTextareaValue(e.target.value);
    onInputChange?.(e);
  };

  let placeholder;
  if (speechToText.isListening) { placeholder = "Listening to your voice..."; }
  else if (isHomeState) { placeholder = "Ask me anything..."; }
  else { placeholder = "Type your query here..."; }

  return (
    <TextArea
      value={textareaValue}
      onChange={handleChange}
      onPressEnter={handleKeyPress}
      placeholder={placeholder}
      disabled={loading}
      autoSize={{ minRows: 2, maxRows: 5 }}
      className="!w-full !min-w-0 border-0 shadow-none px-3 mt-2 mb-2
        focus:ring-0 focus:outline-none focus:shadow-none
        bg-transparent text-base leading-relaxed text-gray-700"
      style={{
        resize: "none",
        boxShadow: "none",
        outline: "none",
        color: textareaValue.includes("__") ? "#9ca3af" : "#111827", // gray if template placeholders present
      }}
    />
  );
};

PromptTextArea.propTypes = {
  currentActiveAgent: PropTypes.object,
  promptTemplate: PropTypes.arrayOf(PropTypes.string),
  promptVariables: PropTypes.arrayOf(PropTypes.string),
  onInputChange: PropTypes.func,
  handleKeyPress: PropTypes.func,
  loading: PropTypes.bool,
  speechToText: PropTypes.shape({ isListening: PropTypes.bool }),
  isHomeState: PropTypes.bool,
};

export default PromptTextArea;
