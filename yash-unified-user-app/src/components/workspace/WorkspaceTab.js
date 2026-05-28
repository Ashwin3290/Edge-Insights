import React, { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Empty, Spin, Typography, List, Dropdown } from "antd";
import {
  FolderOutlined,
  DownOutlined,
  MoreOutlined,
  EditOutlined,
  DeleteOutlined
} from "@ant-design/icons";
import {
  fetchListOfSessionByWorkspace,
  fetchListOfWorkspaces,
  fetchWorkspaceDetails,
} from "../../../redux/features/workspace/workspaceActions";
import * as Icons from "lucide-react";
import {
  setCurrentActiveSession,
  setNewConversations
} from "../../../redux/features/chat/chatSlice";
import {
  getConverstionsBySessionId,
  s3UploadedAttachments,
  stopSpeech
} from "../../../redux/features/chat/chatActions";
import { setCurrentActiveWorkspace } from "../../../redux/features/workspace/workspaceSlice";
import UpdateWorkSpace from "./UpdateWorkSpace";

const { Text } = Typography;

const WorkspaceTab = () => {
  const dispatch = useDispatch();
  const [expandedWorkspace, setExpandedWorkspace] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const { currentActiveTeams, currentActiveSession } = useSelector(
    (state) => state.chat
  );

  useEffect(() => {
    if (currentActiveTeams?.team_id) {
      dispatch(
        fetchListOfWorkspaces({
          teamId: currentActiveTeams.team_id,
          userId: localStorage.getItem("user_id")
        })
      );
    }
  }, [currentActiveTeams?.team_id, dispatch]);

  const {
    allListOfWorkspaceLoading,
    allListOfWorkspaceError,
    allListOfWorkspace = [],
    allListOfSessionByWorkspaceLoading,
    allListOfSessionByWorkspaceError,
    allListOfSessionByWorkspace = [],
    workspaceDetailsLoading,
    workspaceDetailsError,
    workspaceDetails
  } = useSelector((state) => state.workspace);

  const handleWorkspaceClick = (workspace) => {
    if (expandedWorkspace === workspace.id) {
      setExpandedWorkspace(null);
    } else {
      setExpandedWorkspace(workspace.id);
      dispatch(
        fetchListOfSessionByWorkspace({
          teamId: currentActiveTeams?.team_id,
          workspaceId: workspace.id
        })
      );
      dispatch(setCurrentActiveWorkspace(workspace));
    }
  };

  const handleSessionClick = useCallback(
    async (session, e) => {
      e.stopPropagation();
      dispatch(stopSpeech());
      dispatch(setNewConversations(false));
      try {
        const result = await dispatch(getConverstionsBySessionId(session.id));
        dispatch(setCurrentActiveSession(result?.payload?.data?.data));
        dispatch(
          s3UploadedAttachments({
            userId: localStorage.getItem("user_id"),
            agentId: result?.payload?.data?.data?.agent?.agent_id
          })
        );
      } catch (error) {
        console.error("Error fetching conversations:", error);
      }
    },
    [dispatch]
  );

  const handleWorkspaceEdit = (workspace, e) => {
    e.stopPropagation();
    dispatch(fetchWorkspaceDetails(workspace.id));
    setIsEditModalOpen(true);
  };

  const handleWorkspaceDelete = (workspace, e) => {
    e.stopPropagation();
    console.log("Delete workspace:", workspace);
    // Add your workspace delete logic here
  };

  const handleSessionDelete = (session, e) => {
    e.stopPropagation();
    console.log("Delete session:", session);
    // Add your session delete logic here
  };

  const workspaceMenuItems = (workspace) => [
    {
      key: "edit",
      label: "Edit",
      icon: <EditOutlined />,
      onClick: (e) => handleWorkspaceEdit(workspace, e.domEvent)
    },
    {
      key: "delete",
      label: "Delete",
      icon: <DeleteOutlined />,
      danger: true,
      onClick: (e) => handleWorkspaceDelete(workspace, e.domEvent)
    }
  ];

  const sessionMenuItems = (session) => [
    {
      key: "delete",
      label: "Delete",
      icon: <DeleteOutlined />,
      danger: true,
      onClick: (e) => handleSessionDelete(session, e.domEvent)
    }
  ];

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
  };

  if (allListOfWorkspaceLoading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
        <Spin size="large" />
      </div>
    );
  }

  if (allListOfWorkspaceError) {
    return (
      <div style={{ padding: "20px" }}>
        <Empty description="Error loading workspaces" />
      </div>
    );
  }

  if (!allListOfWorkspace.length) {
    return (
      <div style={{ padding: "20px" }}>
        <Empty description="No workspaces found" />
      </div>
    );
  }

  return (
    <div className="p-3px h-min-[calc(100vh - 100px ">
      <List
        dataSource={allListOfWorkspace}
        renderItem={(item) => {
          const isExpanded = expandedWorkspace === item.id;
          const workspaceSessions = Array.isArray(allListOfSessionByWorkspace)
            ? allListOfSessionByWorkspace
            : [];

          let sessionContent;
          if (allListOfSessionByWorkspaceLoading) {
            sessionContent = <div style={{ display: "flex", justifyContent: "center", padding: "20px" }}><Spin /></div>;
          } else if (allListOfSessionByWorkspaceError) {
            sessionContent = <Empty description="Error loading sessions" />;
          } else if (!allListOfSessionByWorkspace || allListOfSessionByWorkspace.length === 0) {
            sessionContent = <Empty description="No sessions found" />;
          } else if (workspaceSessions.length === 0) {
            sessionContent = <Empty description="No sessions found" />;
          } else {
            sessionContent = (
              <List
                dataSource={workspaceSessions}
                renderItem={(session) => {
                  const isActive =
                    currentActiveSession && currentActiveSession.session_id === session.id;

                  return (
                    <List.Item
                      key={session.id}
                      className={`rounded-lg cursor-pointer transition-colors duration-200 border-none mb-2 ${
                        isActive
                          ? "bg-[#F1F2F3] hover:bg-[#bcdcfc] border-l-4 border-l-blue-500"
                          : "hover:bg-[#F1F2F3]"
                      }`}
                      style={{ border: "none" }}
                      onClick={(e) => handleSessionClick(session, e)}
                    >
                      <div className="flex items-center w-full rounded-lg">
                        <div className="flex-shrink-0 mr-2">
                          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                            <Icons.File className="w-5 h-5 text-gray-500" />
                          </div>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-sm font-normal overflow-hidden whitespace-nowrap ${
                                isActive ? "text-blue-600 font-medium" : "text-[#A7A7A7]"
                              }`}
                            >
                              {session.session_title || "New Chat"}
                            </span>
                          </div>
                        </div>

                        <Dropdown
                          menu={{ items: sessionMenuItems(session) }}
                          trigger={["click"]}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreOutlined
                            style={{
                              fontSize: "16px",
                              padding: "4px",
                              cursor: "pointer",
                              color: "#8c8c8c",
                              marginLeft: "8px"
                            }}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </Dropdown>
                      </div>
                    </List.Item>
                  );
                }}
              />
            );
          }

          return (
            <List.Item
              key={item.id}
              style={{
                marginBottom: "16px",
                cursor: "pointer",
                padding: "16px",
                backgroundColor: "#F6F6FD",
                border: "1px solid #f0f0f0",
                borderRadius: "8px"
              }}
              onClick={() => handleWorkspaceClick(item)}
            >
              <div style={{ width: "100%" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", flex: 1 }}>
                    <FolderOutlined
                      style={{ color: "#5C53C0", fontSize: "18px", marginRight: "12px" }}
                    />
                    <Text className="overflow-hidden whitespace-nowrap text-sm font-medium text-[#212121]">
                      {item.name || "New Chat"}
                    </Text>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Dropdown
                      menu={{ items: workspaceMenuItems(item) }}
                      trigger={["click"]}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreOutlined
                        style={{
                          fontSize: "16px",
                          padding: "4px",
                          cursor: "pointer",
                          color: "#8c8c8c"
                        }}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </Dropdown>
                    <DownOutlined
                      style={{
                        transition: "transform 0.3s",
                        transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                        fontSize: "12px"
                      }}
                    />
                  </div>
                </div>

                {isExpanded && (
                  <div
                    style={{ marginTop: "16px", paddingTop: "16px", borderTop: "1px solid #f0f0f0" }}
                  >
                    {sessionContent}
                  </div>
                )}
              </div>
            </List.Item>
          );
        }}
      />

      {/* Update Workspace Modal */}
      <UpdateWorkSpace
        isModalOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        workspaceDetails={workspaceDetails}
        workspaceDetailsLoading={workspaceDetailsLoading}
        workspaceDetailsError={workspaceDetailsError}
      />
    </div>
  );
};

export default WorkspaceTab;
