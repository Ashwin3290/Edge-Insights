import React, { useState, useEffect } from "react";
import PropTypes from "prop-types";
import { Modal, Tabs, Collapse, Button, Spin, Empty, Tooltip } from "antd";
import { BookOutlined, DownloadOutlined, CodeOutlined } from "@ant-design/icons";
import { useDispatch, useSelector } from "react-redux";
import { userGuide } from "../../redux/features/chat/chatActions";
import { URL } from "../../utils/constants";
import { postService } from "../../Services";
import * as Icon from "lucide-react";

const getPresignedUrl = async (key) => {
  if (!key || typeof key !== "string") {
    console.warn("Invalid key provided to getPresignedUrl:", key);
    return null;
  }
  try {
    const response = await postService(`${URL}/generate-s3-presigned-urls`, {
      action: "view",
      documents: [{ key }],
    });

    const url = response?.data?.data?.documents?.[0]?.url;
    if (!url) {
      console.warn("No URL found in response:", response);
      return null;
    }
    return url;
  } catch (error) {
    console.error("Presigned URL error:", error);
    return null;
  }
};

const Guide = ({ isOpen = false, onClose = null }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("faq");
  const [guides, setGuides] = useState({
    assigned_agents: [],
    platform_agents: [],
    faqs: []
  });
  const [loadingGuides, setLoadingGuides] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const { currentActiveTeams } = useSelector((state) => state.chat);
  const dispatch = useDispatch();

  // Handle external isOpen prop
  useEffect(() => {
    if (isOpen) {
      showGuideModal();
    }
  }, [isOpen]);

  const showGuideModal = () => {
    setIsModalOpen(true);
    setLoadingGuides(true);
    setGuides({ assigned_agents: [], platform_agents: [], faqs: [] });

    dispatch(
      userGuide({
        userId: localStorage.getItem("user_id"),
        teamId: currentActiveTeams?.team_id
      })
    )
      .unwrap()
      .then((response) => {
        if (response.data) {
          setGuides({
            assigned_agents: response.data.assigned_agents || [],
            platform_agents: response.data.platform_agents || [],
            faqs: response.data.platform_guides || []
          });
        } else {
          setGuides({ assigned_agents: [], platform_agents: [], faqs: [] });
        }
      })
      .catch((err) => {
        console.error("Error loading guides:", err);
        setGuides({ assigned_agents: [], platform_agents: [], faqs: [] });
      })
      .finally(() => setLoadingGuides(false));
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setGuides({ assigned_agents: [], platform_agents: [], faqs: [] });
    if (onClose) onClose();
  };

  const renderGuideContent = (guide) => (
    <div className="flex flex-col gap-2 px-2 py-1 bg-white rounded-b-xl">
      {guide.objective && (
        <div className="flex items-start mb-1">
          <span className="text-gray-500 text-xs sm:text-sm min-w-[70px] sm:min-w-[90px]">Objective:</span>
          <span className="text-gray-700 text-xs sm:text-sm ml-2">{guide.objective}</span>
        </div>
      )}
      {guide.description && (
        <div className="flex items-start mb-1">
          <span className="text-gray-500 text-xs sm:text-sm min-w-[70px] sm:min-w-[90px]">Description:</span>
          <span className="text-gray-700 text-xs sm:text-sm ml-2">{guide.description}</span>
        </div>
      )}
    </div>
  );

  const renderGuidesList = (guidesList, showDownload = false, emptyDescription = "No guides available yet.") => {
    if (guidesList.length === 0) {
      return (
        <div className="h-full flex flex-col justify-center items-center min-h-[300px]">
          <Empty
            image={<BookOutlined className="text-6xl text-gray-300" />}
            description={<span className="text-gray-500 text-sm">{emptyDescription}</span>}
          />
        </div>
      );
    }

    const panels = guidesList.map((guide, idx) => ({
      key: idx.toString(),
      label: (
        <div className="flex items-center gap-2 sm:gap-3 h-full">
          <span className="font-medium text-white text-xs sm:text-sm">{idx + 1}.</span>
          {guide.agent_logo && Icon[guide.agent_logo] ? (
            React.createElement(Icon[guide.agent_logo], { className: "w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" })
          ) : (
            <CodeOutlined className="text-base sm:text-lg text-white flex-shrink-0" />
          )}
          <Tooltip title={guide.agent_name} placement="top">
            <span
              className={`font-medium text-white text-xs sm:text-sm truncate block ${showDownload && guide.document ? 'max-w-[120px] sm:max-w-[220px]' : 'max-w-[180px] sm:max-w-[300px]'}`}
            >
              {guide.agent_name}
            </span>
          </Tooltip>
        </div>
      ),
      children: renderGuideContent(guide),
      extra: showDownload && guide.document && (
        <Button
          type="default"
          icon={<DownloadOutlined style={{ fontSize: 14 }} />}
          size="small"
          loading={downloadingId === (guide.id || idx)}
          disabled={downloadingId !== null}
          className="rounded-full border-1 border-white text-white bg-[#5C53C0] px-2 sm:px-3 flex items-center gap-1.5 sm:gap-3"
          style={{ boxShadow: 'none', transition: 'background 0.2s' }}
          onMouseEnter={e => e.currentTarget.style.background = '#4b43a6'}
          onMouseLeave={e => e.currentTarget.style.background = '#5C53C0'}
          onClick={async (e) => {
            e.stopPropagation();
            const id = guide.id || idx;
            setDownloadingId(id);
            try {
              const url = await getPresignedUrl(guide.document);
              if (url) {
                globalThis.open(url, '_blank', 'noopener,noreferrer');
              }
            } finally {
              setDownloadingId(null);
            }
          }}
        >
          <span className="hidden sm:inline mt-[1px]">Download</span>
        </Button>
      ),
      className: "mb-3 rounded-lg overflow-hidden shadow-sm",
      showArrow: true
    }));

    return (
      <Collapse
        accordion
        items={panels}
        expandIconPosition="end"
        className="bg-transparent border-none [&_.ant-collapse-item]:border-none [&_.ant-collapse-header]:!bg-[#5C53C0] [&_.ant-collapse-header]:!text-white [&_.ant-collapse-header]:!h-10 [&_.ant-collapse-header]:!px-3 [&_.ant-collapse-header]:sm:!px-5 [&_.ant-collapse-header]:!rounded-[16px] [&_.ant-collapse-header]:!border-t-[#DEE4EE] [&_.ant-collapse-header]:!border-t-[1px] [&_.ant-collapse-header]:!flex [&_.ant-collapse-header]:!items-center [&_.ant-collapse-header-text]:!flex [&_.ant-collapse-header-text]:!items-center [&_.ant-collapse-item]:!mb-2 [&_.ant-collapse-item]:!bg-transparent [&_.ant-collapse-item]:!rounded-[16px] [&_.ant-collapse-item-active_.ant-collapse-header]:!rounded-t-[16px] [&_.ant-collapse-item-active_.ant-collapse-header]:!rounded-b-none [&_.ant-collapse-item-active]:!rounded-b-[16px] [&_.ant-collapse-header:hover]:!bg [&_.ant-collapse-header:hover]:!from-purple-700 [&_.ant-collapse-header:hover]:!to-purple-800 [&_.ant-collapse-expand-icon]:!text-white [&_.ant-collapse-content]:!border-none [&_.ant-collapse-content]:!rounded-b-lg [&_.ant-collapse-content-box]:!p-0"
      />
    );
  };

  const renderFAQsList = (_incomingFaqsList) => {
    if (_incomingFaqsList.length === 0) {
      return (
        <div className="h-full flex flex-col justify-center items-center min-h-[300px]">
          <Empty
            image={<BookOutlined className="text-6xl text-gray-300" />}
            description={<span className="text-gray-500 text-sm">No platform guides yet.</span>}
          />
        </div>
      );
    }

    const panels = _incomingFaqsList.map((faq, idx) => ({
      key: faq.id || idx.toString(),
      label: (
        <div className="flex items-center gap-2 sm:gap-3 h-full">
          <span className="font-medium text-white text-xs sm:text-sm">{idx + 1}.</span>
          <Tooltip title={faq.file_name} placement="top">
            <span className="font-medium text-white text-xs sm:text-sm truncate block max-w-[180px] sm:max-w-[300px]">
              {faq.file_name}
            </span>
          </Tooltip>
        </div>
      ),
      children: null,
      extra: faq.s3_url && (
        <Button
          type="default"
          icon={<DownloadOutlined style={{ fontSize: 14 }} />}
          size="small"
          loading={downloadingId === (faq.id || idx)}
          disabled={downloadingId !== null}
          className="rounded-full border-1 border-white text-white bg-[#5C53C0] px-2 sm:px-3 flex items-center gap-1.5 sm:gap-3"
          style={{ boxShadow: 'none', transition: 'background 0.2s' }}
          onMouseEnter={e => e.currentTarget.style.background = '#4b43a6'}
          onMouseLeave={e => e.currentTarget.style.background = '#5C53C0'}
          onClick={async (e) => {
            e.stopPropagation();
            const id = faq.id || idx;
            setDownloadingId(id);
            try {
              const key = new globalThis.URL(faq.s3_url).pathname.replace(/^\/+/, '');
              const url = await getPresignedUrl(key);
              if (url) {
                globalThis.open(url, '_blank', 'noopener,noreferrer');
              }
            } finally {
              setDownloadingId(null);
            }
          }}
        >
          <span className="hidden sm:inline mt-[1px]">Download</span>
        </Button>
      ),
      className: "mb-3 rounded-lg overflow-hidden shadow-sm",
      showArrow: false,
      collapsible: 'disabled'
    }));

    return (
      <Collapse
        accordion
        items={panels}
        expandIconPosition="end"
        className="bg-transparent border-none [&_.ant-collapse-item]:border-none [&_.ant-collapse-header]:!bg-[#5C53C0] [&_.ant-collapse-header]:!text-white [&_.ant-collapse-header]:!h-10 [&_.ant-collapse-header]:!px-3 [&_.ant-collapse-header]:sm:!px-5 [&_.ant-collapse-header]:!rounded-[16px] [&_.ant-collapse-header]:!border-t-[#DEE4EE] [&_.ant-collapse-header]:!border-t-[1px] [&_.ant-collapse-header]:!flex [&_.ant-collapse-header]:!items-center [&_.ant-collapse-header-text]:!flex [&_.ant-collapse-header-text]:!items-center [&_.ant-collapse-item]:!mb-2 [&_.ant-collapse-item]:!bg-transparent [&_.ant-collapse-item]:!rounded-[16px] [&_.ant-collapse-item-active_.ant-collapse-header]:!rounded-t-[16px] [&_.ant-collapse-item-active_.ant-collapse-header]:!rounded-b-none [&_.ant-collapse-item-active]:!rounded-b-[16px] [&_.ant-collapse-header:hover]:!bg [&_.ant-collapse-header:hover]:!from-purple-700 [&_.ant-collapse-header:hover]:!to-purple-800 [&_.ant-collapse-expand-icon]:!text-white [&_.ant-collapse-content]:!border-none [&_.ant-collapse-content]:!rounded-b-lg [&_.ant-collapse-content-box]:!p-0 [&_.ant-collapse-header]:!cursor-default"
      />
    );
  };

  const tabItems = [
    {
      key: "faq",
      label: `Platform Guides (${guides.faqs.length})`,
      children: loadingGuides ? (
        <div className="flex justify-center items-center py-12">
          <Spin size="small" />
        </div>
      ) : (
        <div className="bg-[#F6F6FD] rounded-[16px]" style={{ padding: '12px 6px' }}>
          <div className="pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent" style={{ maxHeight: 'calc(90vh - 220px)', overflowY: 'auto' }}>
            {renderFAQsList(guides.faqs)}
          </div>
        </div>
      )
    },
    {
      key: "assigned",
      label: `Assigned Agents (${guides.assigned_agents.length})`,
      children: loadingGuides ? (
        <div className="flex justify-center items-center py-12">
          <Spin size="small" />
        </div>
      ) : (
        <div className="bg-[#F6F6FD] rounded-[16px]" style={{ padding: '12px 6px' }}>
          <div className="pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent" style={{ maxHeight: 'calc(90vh - 220px)', overflowY: 'auto' }}>
            {renderGuidesList(guides.assigned_agents, true, "No assigned agents yet.")}
          </div>
        </div>
      )
    },
    {
      key: "platform",
      label: `All Agents (${guides.platform_agents.length})`,
      children: loadingGuides ? (
        <div className="flex justify-center items-center py-12">
          <Spin size="small" />
        </div>
      ) : (
        <div className="bg-[#F6F6FD] rounded-[16px]" style={{ padding: '12px 6px' }}>
          <div className="pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent" style={{ maxHeight: 'calc(90vh - 220px)', overflowY: 'auto' }}>
            {renderGuidesList(guides.platform_agents, false, "No agents available yet.")}
          </div>
        </div>
      )
    }
  ];

  return (
    <>

      {/* <Tooltip placement="topRight" title="Agents User Guide">
        <button
          type="button"
          onClick={showGuideModal}
          aria-label="Agents User Guide"
          className="flex items-center justify-center h-8 w-8 transition-colors"
          style={{ zIndex: 999 }}
        >
          <Icon.BookOpenText className="h-5 w-5 text-white" />
        </button>
      </Tooltip> */}


      <Modal
        title={

          <div className="flex items-center justify-between w-full mb-2.5">
            <span className="text-base sm:text-lg font-semibold text-[#3E3696]">
              User Guides
            </span>
            <button
              type="button"
              tabIndex={0}
              onClick={closeModal}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeModal(); } }}
              className="text-[#6F6D8A] font-semibold text-lg cursor-pointer rounded-lg transition-colors duration-200"
            >
              ✕
            </button>
          </div>
        }
        closable={false}
        open={isModalOpen}
        centered
        onCancel={closeModal}
        footer={null}
        width="100%"
        className="p-6 max-w-[600px] sm:max-w-[600px]"
      >
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          className="px-2 sm:px-6 [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav-wrap]:!pl-0 [&_.ant-tabs-tab]:!text-[#717196] [&_.ant-tabs-tab]:!font-medium [&_.ant-tabs-tab]:!text-[12px] [&_.ant-tabs-tab]:!px-4 [&_.ant-tabs-tab]:!pb-0 [&_.ant-tabs-tab]:!m-0 [&_.ant-tabs-tab:hover]:!text-[#5C53C0] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-[#26215B] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!font-medium [&_.ant-tabs-ink-bar]:!bg-[#5C53C0] [&_.ant-tabs-tab-btn]:!pb-2"
        />
      </Modal>
    </>
  );
};

Guide.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
};

export default Guide