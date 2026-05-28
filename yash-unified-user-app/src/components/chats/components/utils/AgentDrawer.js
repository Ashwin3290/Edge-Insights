"use client";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  X,
} from "lucide-react";
import {
  setCurrentActiveAgent,
  setCurrentActiveSession,
  setNewConversations,
} from "../../../../../redux/features/chat/chatSlice";
import { invokeServerBackend, stopSpeech } from "../../../../../redux/features/chat/chatActions";
import * as Icons from "lucide-react";

const getAgentIcon = (agentLogo) => {
  return Icons[agentLogo] || Icons.Shield; // default
};

const AccessDrawer = () => {
  const [isHovered, setIsHovered] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const dispatch = useDispatch();
  const { allAgentCards = [], currentActiveAgent } = useSelector(
    (state) => state.chat
  );

  const filteredAgents = allAgentCards.filter((agent) =>
    agent.agent_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const agentClickHandler = (agent) => {
    dispatch(setCurrentActiveAgent(agent));
    dispatch(invokeServerBackend({ agentBackendHostname: agent?.agentBackendHostname, agentHostname: agent?.agentHostname }));
    dispatch(setNewConversations(true));
    dispatch(setCurrentActiveSession(null));
    dispatch(stopSpeech());
  };

  const clearSearch = () => setSearchTerm("");

  return (
    <aside
      aria-label="Agent drawer"
      className={`fixed right-0 top-14
                bg-gradient-to-br from-purple-400 via-blue-500 via-blue-500 to-violet-900

                shadow-2xl rounded-l-lg z-50
                flex flex-col items-center
                transition-all duration-300
                ${isHovered ? "w-60 p-2" : "w-12 p-1"
        }  // collapsed width smaller
                h-64 border border-purple-300/40 backdrop-blur-sm`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Search Input */}
      <div className="mb-1 w-full relative flex items-center justify-center">
        {isHovered ? (
          <>
            <input
              type="text"
              placeholder="Search Agents..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full py-1 pl-3 pr-10 rounded-md bg-white/20 text-white placeholder:text-white/80 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-pink-300/50 transition-all duration-300"
            />
            {searchTerm && (
              <X
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-white/80 hover:text-white"
                size={18}
                onClick={clearSearch}
              />
            )}
          </>
        ) : (
          ""
          // <Tooltip title="Search Agents" className="pt-2">
          //   <Search className="text-white cursor-pointer" size={18} />
          // </Tooltip>
        )}
      </div>

      {/* Agent List */}
      <div
        className="w-full flex flex-col flex-1 overflow-y-auto 
      scrollbar-hide [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {filteredAgents.map((agent, index) => {
          const IconComponent = getAgentIcon(agent.agent_logo);
          const isSelected = currentActiveAgent?.agent_id === agent.agent_id;

          return (
            <button
              key={agent.agent_id || index}
              type="button"
              onClick={() => agentClickHandler(agent)}
              className={`flex items-center w-full mb-2
                          ${isHovered ? "p-2" : "p-2 justify-center"}
                          rounded-lg cursor-pointer
                          transition-all duration-200 transform border-0 bg-transparent
                          ${isSelected
                  ? "bg-white/25 text-white backdrop-blur-sm shadow-lg scale-105"
                  : "text-white/95 hover:bg-white/15 hover:text-white hover:shadow-md hover:scale-105"
                }`}
            >
              <IconComponent
                className="text-white"
                size={isHovered ? 20 : 18} // smaller icon when collapsed
              />

              {/* Show names only on hover */}
              <span
                className={`transition-all duration-300 whitespace-nowrap
                            ${isHovered
                    ? "ml-3 opacity-100 translate-x-0"
                    : "ml-0 opacity-0 w-0 overflow-hidden"
                  }`}
              >
                {agent.agent_name}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
};

export default AccessDrawer;
