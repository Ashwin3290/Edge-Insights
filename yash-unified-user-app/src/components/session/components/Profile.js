import React, { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import {
  Card,
  Modal,
  Tag,
  Button,
  Space,
  Row,
  Col,
  Typography,
  Spin,
  Radio,
  Tabs,
  Table,
  DatePicker,
  Select,
  message,
  Input,
  Pagination,
} from "antd";


import { getUserProfile, getUsageReport } from "../../../redux/features/chat/chatActions";
import { unwrapResult } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import { Ticket, User } from "lucide-react";
import TicketsModal from "./TicketsModal";
import ProfileFilesTab from "./ProfileFilesTab";
import dayjs from 'dayjs';
import * as XLSX from 'xlsx-js-style';
import * as Icons from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, LabelList, Legend } from 'recharts';
const { Text } = Typography;
const generateMonthOptions = () => {
  const options = [];
  const currentDate = dayjs();
  const currentYear = currentDate.year();
  const currentMonth = currentDate.month(); // 0-11

  // Show months of current year from Jan up to current month (ascending)
  for (let month = 0; month <= currentMonth; month++) {
    const date = dayjs(`${currentYear}-${(month + 1).toString().padStart(2, '0')}-01`);
    options.push({
      value: date.format('YYYY-MM'),
      label: date.format('MMMM YYYY'),
      year: currentYear,
      monthIndex: month
    });
  }

  return options;
};
const generateQuarterOptions = () => {
  const options = [];
  const currentDate = dayjs();
  const currentYear = currentDate.year();
  const currentQuarter = Math.floor(currentDate.month() / 3) + 1;

  // Show quarters of current year from Q1 up to current quarter (ascending)
  for (let quarter = 1; quarter <= currentQuarter; quarter++) {
    options.push({
      value: `${currentYear}-Q${quarter}`,
      label: `Q${quarter} ${currentYear}`,
      quarterLabel: `Q${quarter} (${['Jan-Mar', 'Apr-Jun', 'Jul-Sep', 'Oct-Dec'][quarter - 1]})`,
      year: currentYear,
      quarterIndex: quarter
    });
  }

  return options;
};

const generateYearOptions = () => {
  const options = [];
  const currentYear = dayjs().year();
  const startYear = 2025;

  // Show years from startYear up to currentYear (ascending)
  for (let year = startYear; year <= currentYear; year++) {
    options.push({
      value: year.toString(),
      label: year.toString()
    });
  }

  return options;
};


const TICKETS_PER_PAGE = 5;

const resolveMonthlyDates = (selectedPeriod) => {
  const [year, month] = selectedPeriod.split('-');
  const selectedDate = dayjs(`${year}-${month}-01`);
  const today = dayjs();
  const startDate = selectedDate.startOf('month').format('YYYY-MM-DD');
  const endDate = selectedDate.isSame(today, 'month')
    ? today.format('YYYY-MM-DD')
    : selectedDate.endOf('month').format('YYYY-MM-DD');
  const periodLabel = selectedDate.format('MMM_YYYY');
  return { startDate, endDate, periodLabel };
};

const resolveQuarterlyDates = (selectedPeriod) => {
  const [year, qPart] = selectedPeriod.split('-Q');
  const quarterNum = Number.parseInt(qPart, 10);
  const today = dayjs();
  const startMonth = (quarterNum - 1) * 3;
  const endMonth = startMonth + 2;
  const quarterStartDate = dayjs(`${year}-${(startMonth + 1).toString().padStart(2, '0')}-01`);
  const quarterEndDate = dayjs(`${year}-${(endMonth + 1).toString().padStart(2, '0')}-01`).endOf('month');
  const startDate = quarterStartDate.format('YYYY-MM-DD');
  const endDate = (quarterStartDate.isSame(today, 'quarter') && quarterEndDate.isAfter(today))
    ? today.format('YYYY-MM-DD')
    : quarterEndDate.format('YYYY-MM-DD');
  const periodLabel = `Q${quarterNum}_${year}`;
  return { startDate, endDate, periodLabel };
};

const resolveYearlyDates = (selectedPeriod) => {
  const year = selectedPeriod;
  const selectedDate = dayjs(`${year}-01-01`);
  const today = dayjs();
  const startDate = selectedDate.startOf('year').format('YYYY-MM-DD');
  const endDate = selectedDate.isSame(today, 'year')
    ? today.format('YYYY-MM-DD')
    : selectedDate.endOf('year').format('YYYY-MM-DD');
  const periodLabel = year;
  return { startDate, endDate, periodLabel };
};

const getPeriodLabel = (durationType) => {
  if (durationType === 'monthly') return 'month';
  if (durationType === 'quarterly') return 'quarter';
  return 'year';
};

const resolveDatesForPeriod = (durationType, selectedPeriod) => {
  if (durationType === 'monthly') return resolveMonthlyDates(selectedPeriod);
  if (durationType === 'quarterly') return resolveQuarterlyDates(selectedPeriod);
  return resolveYearlyDates(selectedPeriod);
};

const buildExcelRows = (groupedData) => {
  const excelRows = [];
  let grandTotalTokens = 0;
  let grandTotalCost = 0;
  let serialNumber = 1;

  Object.values(groupedData).forEach((user) => {
    let userTotalTokens = 0;
    let userTotalCost = 0;

    user.agents.forEach((agent) => {
      excelRows.push({
        "S.No": serialNumber++,
        "User Name": `${user.user_first_name} ${user.user_last_name}`,
        "Email": user.user_email,
        "Agent/Workspace Name": agent.agent_name,
        "Type": agent.usage_source_type !== null && agent.usage_source_type !== undefined ? String(agent.usage_source_type) : '',
        "Total Tokens": agent.total_tokens || 0,
        "Total Cost ($)": Number.parseFloat((agent.total_token_cost || 0).toFixed(4))
      });

      userTotalTokens += (agent.total_tokens || 0);
      userTotalCost += (agent.total_token_cost || 0);
    });

    excelRows.push({
      "S.No": "",
      "User Name": "",
      "Email": "",
      "Agent/Workspace Name": "User Total",
      "Type": "",
      "Total Tokens": userTotalTokens,
      "Total Cost ($)": Number.parseFloat((userTotalCost || 0).toFixed(4))
    }, {
      "S.No": "",
      "User Name": "",
      "Email": "",
      "Agent/Workspace Name": "",
      "Type": "",
      "Total Tokens": "",
      "Total Cost ($)": ""
    });

    grandTotalTokens += userTotalTokens;
    grandTotalCost += userTotalCost;
  });

  excelRows.push({
    "S.No": "",
    "User Name": "",
    "Email": "",
    "Agent/Workspace Name": "Grand Total",
    "Type": "",
    "Total Tokens": grandTotalTokens,
    "Total Cost ($)": Number.parseFloat((grandTotalCost || 0).toFixed(4))
  });

  return excelRows;
};

const getExcelRowStyle = (row, col) => {
  const alignment = { horizontal: col >= 6 ? "right" : "left", vertical: "center" };

  if (row["Agent/Workspace Name"] === "User Total") {
    return {
      fill: { fgColor: { rgb: "D6E4FF" } },
      font: { bold: true, color: { rgb: "1E40AF" }, sz: 11 },
      alignment,
      border: {
        top: { style: "medium", color: { rgb: "3B82F6" } },
        bottom: { style: "medium", color: { rgb: "3B82F6" } },
        left: { style: "thin", color: { rgb: "93C5FD" } },
        right: { style: "thin", color: { rgb: "93C5FD" } }
      }
    };
  }

  if (row["Agent/Workspace Name"] === "Grand Total") {
    return {
      fill: { fgColor: { rgb: "10B981" } },
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 13 },
      alignment,
      border: {
        top: { style: "medium", color: { rgb: "059669" } },
        bottom: { style: "medium", color: { rgb: "059669" } },
        left: { style: "medium", color: { rgb: "059669" } },
        right: { style: "medium", color: { rgb: "059669" } }
      }
    };
  }

  if (row["S.No"] !== "") {
    const isEvenRow = row["S.No"] % 2 === 0;
    return {
      fill: { fgColor: { rgb: isEvenRow ? "F5F5F5" : "FFFFFF" } },
      font: { color: { rgb: "000000" }, sz: 10 },
      alignment,
      border: {
        top: { style: "thin", color: { rgb: "D3D3D3" } },
        bottom: { style: "thin", color: { rgb: "D3D3D3" } },
        left: { style: "thin", color: { rgb: "D3D3D3" } },
        right: { style: "thin", color: { rgb: "D3D3D3" } }
      }
    };
  }

  return null;
};

const applyExcelRowStyles = (worksheet, excelRows, headerRange) => {
  // Apply alternate row styles to data rows
  for (let r = 1; r <= excelRows.length; r++) {
    for (let c = 0; c <= headerRange.e.c; c++) {
      const cellAddress = XLSX.utils.encode_cell({ r, c });
      if (!worksheet[cellAddress]) continue;

      const isAlternate = r % 2 === 0;
      worksheet[cellAddress].s = {
        fill: { fgColor: { rgb: isAlternate ? "F2F2F2" : "FFFFFF" } }, // Light grey or white
        font: { sz: 10 },
        alignment: { horizontal: "center", vertical: "center" },
        border: {
          top: { style: "thin", color: { rgb: "E9E9E9" } },
          bottom: { style: "thin", color: { rgb: "E9E9E9" } },
          left: { style: "thin", color: { rgb: "E9E9E9" } },
          right: { style: "thin", color: { rgb: "E9E9E9" } }
        }
      };
    }
  }
};

const groupUsageData = (rows) => {
  return rows.reduce((acc, item) => {
    const key = item.user_email;
    if (!acc[key]) {
      acc[key] = {
        user_first_name: item.user_first_name,
        user_last_name: item.user_last_name,
        user_email: item.user_email,
        agents: []
      };
    }
    acc[key].agents.push({
      agent_name: item.agent_name,
      agent_name_constant: item.agent_name_constant,
      usage_source_type: item.usage_source_type,
      total_tokens: item.total_tokens,
      total_token_cost: item.total_token_cost
    });
    return acc;
  }, {});
};

const buildExcelWorksheet = (excelRows) => {
  const worksheet = XLSX.utils.json_to_sheet(excelRows);

  // Set column widths
  worksheet["!cols"] = [
    { wch: 8 },   // S.No
    { wch: 25 },  // User Name
    { wch: 35 },  // Email
    { wch: 35 },  // Agent/Workspace Name
    { wch: 20 },  // Type
    { wch: 15 },  // Total Tokens
    { wch: 15 }   // Total Cost
  ];

  // Apply styles to header row (row 1) - Dark Blue Header
  const headerRange = XLSX.utils.decode_range(worksheet['!ref']);
  for (let col = headerRange.s.c; col <= headerRange.e.c; col++) {
    const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col });
    if (!worksheet[cellAddress]) continue;

    worksheet[cellAddress].s = {
      fill: { fgColor: { rgb: "1F4E78" } }, // Dark blue
      font: { bold: true, color: { rgb: "FFFFFF" }, sz: 12 },
      alignment: { horizontal: "center", vertical: "center" },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } }
      }
    };
  }

  applyExcelRowStyles(worksheet, excelRows, headerRange);
  return worksheet;
};

const generateReportFileName = (selectedTeamName, periodLabel) => {
  const safeName = (selectedTeamName || "Team").replaceAll(/\s+/g, "_");
  return `${safeName}_Usage_Report_${periodLabel}.xlsx`;
};

const DurationSelector = ({
  teamOptions,
  selectedTeam,
  setSelectedTeam,
  durationType,
  setDurationType,
  selectedPeriod,
  setSelectedPeriod,
  dateRange,
  setDateRange,
  isDownloading,
  handleDownloadReport,
  creditTab,
}) => {
  const monthOptions = useMemo(() => generateMonthOptions(), []);
  const quarterOptions = useMemo(() => generateQuarterOptions(), []);
  const yearOptions = useMemo(() => generateYearOptions(), []);

  const getPeriodPlaceholder = () => {
    switch (durationType) {
      case "monthly":
        return "Select Month";
      case "quarterly":
        return "Select Quarter";
      case "yearly":
        return "Select Year";
      default:
        return "Select Period";
    }
  };

  const getPeriodOptions = () => {
    switch (durationType) {
      case "monthly":
        return monthOptions;
      case "quarterly":
        return quarterOptions;
      case "yearly":
        return yearOptions;
      default:
        return [];
    }
  };

  const periodPlaceholder = getPeriodPlaceholder();
  const periodOptions = getPeriodOptions();

  return (
    <div className="bg-[#F6F6FD] border-none rounded-2xl p-3 space-y-4">
      <div className="rounded-[10px] p-[2px] bg-gradient-to-br from-[#DEE4EE] to-[#DEE4EE] focus-within:from-[#DC7CEF] focus-within:via-[#4495EB] focus-within:to-[#66CCE5] transition-all duration-300">
        <Select
          value={selectedTeam}
          onChange={(value) => {
            setSelectedTeam(value);
            setSelectedPeriod(null);
            setDateRange([null, null]);
          }}
          options={teamOptions}
          style={{ width: "100%" }}
          placeholder="Select Team"
          size="large"
          className="w-full rounded-lg [&_.ant-select-selector]:!border-0 [&_.ant-select-selector]:!shadow-none [&_.ant-select-selector]:!bg-white"
          styles={{ popup: { root: { maxHeight: 300, overflow: 'auto' } } }}
        />
      </div>

      <div className="bg-white rounded-lg p-2">
        <div className="text-xs font-medium text-[#3C3B69] mb-3">Duration</div>
        <Radio.Group
          value={durationType}
          onChange={(e) => {
            setDurationType(e.target.value);
            setSelectedPeriod(null);
            setDateRange([null, null]);
          }}
        >
          <div className="flex flex-wrap gap-y-3 gap-x-4 md:gap-x-6">
            <Radio value="monthly" className="m-0 [&.ant-radio-wrapper-checked_.ant-radio-inner]:bg-transparent [&.ant-radio-wrapper-checked_.ant-radio-inner::after]:bg-[#5C53C0] [&.ant-radio-wrapper-checked_.ant-radio-inner]:border-[#5C53C0] [&_.ant-radio+span]:ml-1.5">Monthly</Radio>
            <Radio value="quarterly" className="m-0 [&.ant-radio-wrapper-checked_.ant-radio-inner]:bg-transparent [&.ant-radio-wrapper-checked_.ant-radio-inner::after]:bg-[#5C53C0] [&.ant-radio-wrapper-checked_.ant-radio-inner]:border-[#5C53C0] [&_.ant-radio+span]:ml-1.5">Quarterly</Radio>
            <Radio value="yearly" className="m-0 [&.ant-radio-wrapper-checked_.ant-radio-inner]:bg-transparent [&.ant-radio-wrapper-checked_.ant-radio-inner::after]:bg-[#5C53C0] [&.ant-radio-wrapper-checked_.ant-radio-inner]:border-[#5C53C0] [&_.ant-radio+span]:ml-1.5">Yearly</Radio>
            <Radio value="custom" className="m-0 [&.ant-radio-wrapper-checked_.ant-radio-inner]:bg-transparent [&.ant-radio-wrapper-checked_.ant-radio-inner::after]:bg-[#5C53C0] [&.ant-radio-wrapper-checked_.ant-radio-inner]:border-[#5C53C0] [&_.ant-radio+span]:ml-1.5">Custom</Radio>
          </div>
        </Radio.Group>

        {durationType !== "custom" && (
          <div className="mt-3 min-h-[56px] max-h-[56px]">
            <div className="rounded-[10px] p-0.5 bg-gradient-to-br from-[#DEE4EE] to-[#DEE4EE] focus-within:from-[#DC7CEF] focus-within:via-[#4495EB] focus-within:to-[#66CCE5] transition-all duration-300 w-40 h-[35px]">
              <Select
                value={selectedPeriod}
                onChange={setSelectedPeriod}
                placeholder={periodPlaceholder}
                options={periodOptions}
                styles={{ popup: { root: { maxHeight: 300, overflow: 'auto' } } }}
                className="w-full pb-1 rounded-lg [&_.ant-select-selector]:!border-0 [&_.ant-select-selector]:!shadow-none [&_.ant-select-selector]:!bg-white"
                size="large"
              />
            </div>
          </div>
        )}

        {durationType === "custom" && (
          <div className="mt-3 min-h-0 md:min-h-[56px]">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 md:gap-4">
              <DatePicker
                value={dateRange[0]}
                onChange={(date) => setDateRange([date, dateRange[1]])}
                className="w-full md:w-40 p-1 rounded-lg"
                placeholder="From Date"
                format="DD/MM/YYYY"
                disabledDate={(current) => current && current > dayjs().endOf("day")}
              />
              <DatePicker
                value={dateRange[1]}
                onChange={(date) => setDateRange([dateRange[0], date])}
                className="w-full md:w-40 p-1 rounded-lg"
                placeholder="To Date"
                format="DD/MM/YYYY"
                disabledDate={(current) => current && current > dayjs().endOf("day")}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 mt-3">
          <Button
            icon={<Icons.X size={12} />}
            onClick={() => {
              setSelectedPeriod(null);
              setDateRange([null, null]);
              setDurationType("monthly");
            }}
            className="min-w-[100px] h-[32px] flex items-center justify-center gap-1 px-4 py-2 border-xl border-[#3E3696] text-[#10101D] rounded-2xl transition-all duration-200 font-medium text-sm hover:bg-[#3E3696]/5"
          >
            Cancel
          </Button>
          <Button
            type="primary"
            icon={<Icons.BarChart2 size={12} />}
            loading={isDownloading}
            disabled={
              durationType === "custom"
                ? !dateRange[0] || !dateRange[1]
                : !selectedPeriod
            }
            onClick={() => {
              if (durationType === "custom") {
                handleDownloadReport(selectedTeam, dateRange, durationType, null);
              } else {
                handleDownloadReport(selectedTeam, null, durationType, selectedPeriod);
              }
            }}
            className="min-w-[100px] h-[32px] flex items-center justify-center gap-1 px-4 py-2 rounded-2xl transition-all duration-200 font-medium text-sm !bg-[#3C3394] !border-[#3C3394] text-white hover:!bg-[#4a4299] disabled:!bg-gray-300 disabled:!border-gray-300 disabled:cursor-not-allowed"
          >
            Generate Report
          </Button>
        </div>
      </div>
    </div>
  );
};

DurationSelector.propTypes = {
  teamOptions: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.any, label: PropTypes.string })),
  selectedTeam: PropTypes.any,
  setSelectedTeam: PropTypes.func,
  durationType: PropTypes.string,
  setDurationType: PropTypes.func,
  selectedPeriod: PropTypes.string,
  setSelectedPeriod: PropTypes.func,
  dateRange: PropTypes.array,
  setDateRange: PropTypes.func,
  isDownloading: PropTypes.bool,
  handleDownloadReport: PropTypes.func,
  creditTab: PropTypes.string,
};

const TicketDescriptionContent = ({ ticket, expandedDesc, toggleDescExpand }) => {
  const desc = ticket.description || 'No description provided.';
  const isExpanded = expandedDesc.has(ticket.ticket_id);
  const CHAR_LIMIT = 120;
  const needsTruncation = desc.length > CHAR_LIMIT;
  return (
    <div>
      <Text className="text-sm text-[#26215B] leading-relaxed">
        {needsTruncation && !isExpanded
          ? desc.slice(0, CHAR_LIMIT) + '…'
          : desc}
      </Text>
      {needsTruncation && (
        <button
          onClick={() => toggleDescExpand(ticket.ticket_id)}
          className="block mt-1 text-xs font-semibold text-[#10101D] hover:text-[#5C53C0] transition-colors duration-150 cursor-pointer bg-transparent border-none p-0"
        >
          {isExpanded ? 'View less ↑' : 'View more ↓'}
        </button>
      )}
    </div>
  );
};

TicketDescriptionContent.propTypes = {
  ticket: PropTypes.object.isRequired,
  expandedDesc: PropTypes.instanceOf(Set).isRequired,
  toggleDescExpand: PropTypes.func.isRequired,
};

const getPriorityClassName = (priority) => {
  if (priority === 'high') return 'bg-[#FFEDD9] text-[#DA6D00]';
  if (priority === 'medium') return 'bg-[#FFF8E8] text-[#F2A900]';
  return 'bg-[#E7E7F4] text-[#717196]';
};

const getStatusClassName = (status) => {
  if (status === 'open') return 'bg-[#BCFFD1] text-[#129860]';
  if (status === 'resolved') return 'bg-[#DBEAFE] text-[#1E40AF]';
  return 'bg-[#FEE2E2] text-[#991B1B]';
};

const TicketCard = ({ ticket, expandedDesc, toggleDescExpand }) => {
  const priorityClassName = getPriorityClassName(ticket.priority);
  const statusClassName = getStatusClassName(ticket.status);
  return (
    <Card key={ticket.ticket_id} className="bg-[#F6F6FD] border-0 rounded-2xl">
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-lg font-semibold text-[#26215B] mb-0">
          {ticket.subject?.name || 'Support Request'}
        </h3>
        <div className="flex items-center gap-2">
          <Text className="text-xs text-[#3C3B69] font-normal">Ticket ID</Text>
          <Text className="text-sm font-medium text-[#26215B]">
            {ticket?.devops_ticket_id}
          </Text>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="space-y-4">
          <div>
            <Text className="text-xs font-medium text-[#3C3B69] mb-1 block">Category</Text>
            <Text className="text-sm font-medium text-[#26215B] capitalize">
              {ticket.subject?.type || 'Request'}
            </Text>
          </div>
          <div>
            <Text className="text-xs font-medium text-[#3C3B69] mb-1 block">Priority</Text>
            <Tag className={`text-xs font-semibold border-none rounded-lg px-2.5 ${priorityClassName}`}>
              {ticket.priority.charAt(0).toUpperCase() + ticket.priority.slice(1)}
            </Tag>
          </div>
          <div>
            <Text className="text-xs font-medium text-[#3C3B69] mb-1 block">Status</Text>
            <Tag className={`text-xs font-semibold border-none rounded-lg px-2.5 ${statusClassName}`}>
              {ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}
            </Tag>
          </div>
        </div>

        {/* Middle Column */}
        <div className="space-y-4">
          <div>
            <Text className="text-xs font-normal text-[#3C3B69] mb-1 block">Created</Text>
            <Text className="text-sm font-medium text-[#26215B]">
              {new Date(ticket.created_at).toLocaleDateString('en-US', {
                month: '2-digit',
                day: '2-digit',
                year: 'numeric'
              })} | {new Date(ticket.created_at).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
              })}
            </Text>
          </div>
          <div>
            <Text className="text-xs font-normal text-[#3C3B69] mb-1 block">Organisation</Text>
            <Text className="text-sm font-medium text-[#26215B]">
              {ticket.organization?.name || 'YASH Technologies Pvt. Ltd.'}
            </Text>
          </div>
          <div>
            <Text className="text-xs font-normal text-[#3C3B69] mb-1 block">Assigned to</Text>
            <Text className="text-sm font-medium text-[#26215B]">
              Allocating Support Partner
            </Text>
          </div>
        </div>

        {/* Right Column */}
        <div>
          <Text className="text-xs font-normal text-[#3C3B69] mb-1 block">Description</Text>
          <TicketDescriptionContent
            ticket={ticket}
            expandedDesc={expandedDesc}
            toggleDescExpand={toggleDescExpand}
          />
        </div>
      </div>
    </Card>
  );
};

TicketCard.propTypes = {
  ticket: PropTypes.object.isRequired,
  expandedDesc: PropTypes.instanceOf(Set).isRequired,
  toggleDescExpand: PropTypes.func.isRequired,
};

const TicketsTabContent = ({ profileData, ticketSearch, setTicketSearch, ticketPage, setTicketPage, expandedDesc, toggleDescExpand }) => {
  const allTickets = profileData?.tickets_raised || [];
  const filteredTickets = allTickets.filter((ticket) => {
    const q = ticketSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      (ticket.subject?.name || '').toLowerCase().includes(q) ||
      (ticket.devops_ticket_id || '').toString().toLowerCase().includes(q) ||
      (ticket.priority || '').toLowerCase().includes(q) ||
      (ticket.status || '').toLowerCase().includes(q) ||
      (ticket.subject?.type || '').toLowerCase().includes(q) ||
      (ticket.description || '').toLowerCase().includes(q)
    );
  });
  const totalFiltered = filteredTickets.length;
  const startIdx = (ticketPage - 1) * TICKETS_PER_PAGE;
  const pagedTickets = filteredTickets.slice(startIdx, startIdx + TICKETS_PER_PAGE);

  return (
    <>
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-shrink-0 flex-wrap gap-y-2">
        <div className="flex items-center gap-3">
          <h1 className="m-0 text-[22px] font-semibold text-[#10101D]">Tickets</h1>
          <Tag className="bg-[#EAE8FF] text-[#26215B] rounded-2xl text-xs font-semibold border-none text-center">
            {totalFiltered} {ticketSearch ? 'found' : 'tickets'}
          </Tag>
        </div>
        {/* Search Bar */}
        <div className="rounded-[10px] p-[1.5px] bg-gradient-to-br from-[#DEE4EE] to-[#DEE4EE] focus-within:from-[#DC7CEF] focus-within:via-[#4495EB] focus-within:to-[#66CCE5] transition-all duration-300" style={{ minWidth: 220, maxWidth: 280 }}>
          <Input
            allowClear
            placeholder="Search tickets…"
            value={ticketSearch}
            onChange={(e) => {
              setTicketSearch(e.target.value);
              setTicketPage(1);
            }}
            prefix={<Icons.Search size={14} style={{ color: '#9CA3AF' }} />}
            className="rounded-lg [&_.ant-input]:!border-0 [&_.ant-input]:!shadow-none [&_.ant-input]:!bg-white [&_.ant-input-affix-wrapper]:!border-0 [&_.ant-input-affix-wrapper]:!shadow-none"
            style={{ border: 'none', boxShadow: 'none', backgroundColor: 'white', borderRadius: '8px' }}
          />
        </div>
      </div>

      {/* Ticket Cards */}
      <div className="flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
        <div className="space-y-4">
          {pagedTickets.length > 0 ? (
            <div className="space-y-4">
              {pagedTickets.map((ticket) => (
                <TicketCard
                  key={ticket.ticket_id}
                  ticket={ticket}
                  expandedDesc={expandedDesc}
                  toggleDescExpand={toggleDescExpand}
                />
              ))}
            </div>
          ) : (
            <Card className="bg-[#F6F6FD] border-none rounded-2xl">
              <div className="text-center py-8">
                <Ticket className="w-12 h-12 text-[#D1D5DB] mx-auto mb-3" />
                <Text className="text-[#6F6D8A]">
                  {ticketSearch ? 'No tickets match your search.' : 'No support tickets found'}
                </Text>
              </div>
            </Card>
          )}
        </div>

        {/* Pagination */}
        {totalFiltered > TICKETS_PER_PAGE && (
          <div className="flex justify-center mt-5 pb-2">
            <Pagination
              current={ticketPage}
              pageSize={TICKETS_PER_PAGE}
              total={totalFiltered}
              onChange={(page) => setTicketPage(page)}
              showSizeChanger={false}
              size="small"
              className="[&_.ant-pagination-item-active]:bg-[#3E3696] [&_.ant-pagination-item-active]:border-[#3E3696] [&_.ant-pagination-item-active_a]:text-white [&_.ant-pagination-item:hover]:border-[#5C53C0] [&_.ant-pagination-item:hover_a]:text-[#5C53C0] [&_.ant-pagination-prev:hover_.ant-pagination-item-link]:border-[#5C53C0] [&_.ant-pagination-prev:hover_.ant-pagination-item-link]:text-[#5C53C0] [&_.ant-pagination-next:hover_.ant-pagination-item-link]:border-[#5C53C0] [&_.ant-pagination-next:hover_.ant-pagination-item-link]:text-[#5C53C0]"
            />
          </div>
        )}
      </div>
    </>
  );
};

TicketsTabContent.propTypes = {
  profileData: PropTypes.object,
  ticketSearch: PropTypes.string.isRequired,
  setTicketSearch: PropTypes.func.isRequired,
  ticketPage: PropTypes.number.isRequired,
  setTicketPage: PropTypes.func.isRequired,
  expandedDesc: PropTypes.instanceOf(Set).isRequired,
  toggleDescExpand: PropTypes.func.isRequired,
};

const TeamsTableHeaderCell = (props) => (
  <th {...props} style={{ backgroundColor: '#5C53C0', color: 'white', fontWeight: 600, border: 'none' }} />
);
TeamsTableHeaderCell.propTypes = { children: PropTypes.node };

const AgentsTableHeaderCell = (props) => (
  <th {...props} style={{ backgroundColor: '#5C53C0', color: 'white', fontWeight: 600, borderBottom: 'none' }} />
);
AgentsTableHeaderCell.propTypes = { children: PropTypes.node };

function renderAgentTokenTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background: 'white', border: '1px solid #DEE4EE', borderRadius: 8, padding: '8px 12px', fontSize: 12 }}>
      <p style={{ margin: 0, fontWeight: 600, color: '#10101D', marginBottom: 4 }}>{d.agent}</p>
      <p style={{ margin: 0, color: '#5C53C0' }}>Tokens: <strong>{d.tokens.toLocaleString()}</strong></p>
      <p style={{ margin: '2px 0 0', color: '#717196' }}>Cost: <strong>${d.cost.toFixed(4)}</strong></p>
    </div>
  );
}

const UserProfileDashboard = ({ isOpen: externalIsOpen, onClose: externalOnClose, asPage = false }) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isTicketModalVisible, setIsTicketModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  // Usage Report state
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [dateRange, setDateRange] = useState([null, null]);
  const [creditTab, setCreditTab] = useState('individual');
  const [durationType, setDurationType] = useState('monthly');
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [reportTableData, setReportTableData] = useState(null);
  const [reportViewMode, setReportViewMode] = useState('table');
  const [chartSpacing, setChartSpacing] = useState(60);

  // Tickets search, pagination & description expand state
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketPage, setTicketPage] = useState(1);
  const [expandedDesc, setExpandedDesc] = useState(new Set());

  const toggleDescExpand = (ticketId) => {
    setExpandedDesc((prev) => {
      const next = new Set(prev);
      if (next.has(ticketId)) {
        next.delete(ticketId);
      } else {
        next.add(ticketId);
      }
      return next;
    });
  };

  // Use external control if provided, otherwise use internal state
  const isControlled = externalIsOpen !== undefined;
  const modalOpen = isControlled ? externalIsOpen : isModalVisible;

  const navigationItems = [
    { key: 'overview', label: 'Overview' },
    { key: 'teams', label: 'Teams' },
    { key: 'agents', label: 'Agents' },
    { key: 'tickets', label: 'Tickets' },
    { key: 'files', label: 'Files' },
    { key: 'usage report', label: 'Usage Report' }
  ];
  const { currentActiveTeam } = useSelector((state) => state.chat);


  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(false);

  const dispatch = useDispatch();

  // Fetch profile data when modal opens externally
  React.useEffect(() => {
    if (isControlled && externalIsOpen && !profileData) {
      setLoading(true);
      dispatch(getUserProfile())
        .then(unwrapResult)
        .then((res) => {
          setProfileData(res);
        })
        .catch((err) => {
          console.error("Failed to fetch profile:", err);
          setProfileData(null);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [externalIsOpen, isControlled, dispatch, profileData]);

  // Fetch profile data on mount when rendered as a page
  React.useEffect(() => {
    if (asPage) {
      setLoading(true);
      dispatch(getUserProfile())
        .then(unwrapResult)
        .then((res) => { setProfileData(res); })
        .catch((err) => { console.error("Failed to fetch profile:", err); setProfileData(null); })
        .finally(() => { setLoading(false); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asPage, dispatch]);

  const showModal = () => {
    setIsModalVisible(true);
    setLoading(true);
    dispatch(getUserProfile())
      .then(unwrapResult)
      .then((res) => {
        setProfileData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch profile:", err);
        setProfileData(null);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    if (externalIsOpen) {
      setActiveTab('overview');
      setIsMobileMenuOpen(false); // Ensure mobile menu is closed on open
    }
  }, [externalIsOpen]);

  const handleCancel = () => {
    if (isControlled && externalOnClose) {
      externalOnClose();
    } else {
      setIsModalVisible(false);
    }
    // Reset state after a short delay (so the user doesn't see the tab flip while closing)
    setTimeout(() => {
      setActiveTab('overview');
      setIsMobileMenuOpen(false);
    }, 300);
  };

  const getInitials = (name = "") => {
    const parts = name.trim().split(" ").filter(Boolean);
    return parts.map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "U";
  };

  const validateCustomDateRange = (range) => {
    const today = dayjs();
    if (!range?.[0] || !range?.[1]) { message.info('Please select both start and end dates'); return false; }
    if (range[0].isAfter(range[1])) { message.info('Start date must be before end date'); return false; }
    if (range[1].isAfter(today)) { message.info('End date cannot be in the future'); return false; }
    return true;
  };

  const handleDownloadReport = async (teamId, range, duration, period) => {
    setIsDownloading(true);
    let startDate, endDate;

    try {
      if (duration === 'custom') {
        if (!validateCustomDateRange(range)) return;
        startDate = range[0].format('YYYY-MM-DD');
        endDate = range[1].format('YYYY-MM-DD');
      } else {
        if (!period) {
          message.info(`Please select a ${getPeriodLabel(duration)}`);
          return;
        }
        ({ startDate, endDate } = resolveDatesForPeriod(duration, period));
      }

      if (!teamId) {
        message.info('Please select a team');
        return;
      }

      const action = await Promise.resolve(dispatch(
        getUsageReport({
          teamId,
          startDate,
          endDate,
          type: creditTab === 'individual' ? 'individual' : 'team'
        })
      ));

      const result = unwrapResult(action);
      const rows = result?.data?.data || [];

      if (rows.length > 0) {
        setReportTableData(rows);
      } else {
        message.info("No data available for the selected period");
      }
    } catch (error) {
      console.error('Error downloading report:', error);
      message.error(error?.message || 'Failed to download report. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  // Build option lists for Individual (teams where user is member) and Team (owned teams)
  const individualOptions = useMemo(() => {
    if (!profileData) return [];
    return (profileData.teams || []).map(t => ({
      value: t.team_id,
      label: t.team_name,
    }));
  }, [profileData]);


  const teamOptions = useMemo(() => {
    if (!profileData) return [];
    return (profileData.teams_owned || []).map(t => ({
      value: t.team_id,
      label: t.team_name,
    }));
  }, [profileData]);


  // Default selection per tab: prefer currentActiveTeam, otherwise first available
  useEffect(() => {
    if (!profileData) return;
    const teams = profileData.teams || [];
    const owned = profileData.teams_owned || [];

    if (creditTab === 'individual') {
      if (currentActiveTeam?.team_id && teams.some((x) => x.team_id === currentActiveTeam.team_id)) {
        setSelectedTeam(currentActiveTeam.team_id);
      } else if (teams.length) {
        setSelectedTeam(teams[0].team_id);
      } else {
        setSelectedTeam(null);
      }
    } else if (currentActiveTeam?.team_id && owned.some((x) => x.team_id === currentActiveTeam.team_id)) {
      setSelectedTeam(currentActiveTeam.team_id);
    } else if (owned.length) {
      setSelectedTeam(owned[0].team_id);
    } else {
      setSelectedTeam(null);
    }
  }, [profileData, currentActiveTeam, creditTab]);

  useEffect(() => {
    setSelectedTeam(null);
    setSelectedPeriod(null);
    setDateRange([null, null]);
    setReportTableData(null);
  }, [creditTab]);


  const contentBody = (() => { // NOSONAR - complex render logic that cannot be meaningfully split without major restructuring
    if (loading) {
      return (
        <div className="flex justify-center items-center py-20">
          <Spin size="small" />
        </div>
      );
    }
    if (profileData) {
      return (
        <div className={`${asPage ? 'h-full' : 'h-[calc(100vh-120px)]'} rounded-2xl flex overflow-hidden`}>
          {/* Sidebar */}
          <div
            className={`
      absolute md:relative z-20 h-full transition-all duration-300 ease-in-out
      ${isMobileMenuOpen ? 'left-0' : '-left-full md:left-0'}
      w-[180px] min-w-[180px] border-r border-gray-200 overflow-y-auto flex-shrink-0
    `}
            style={{ background: '#EAE8FF' }}
          >

            <div className="flex justify-end p-2 md:hidden">
              <Button
                type="text"
                onClick={() => setIsMobileMenuOpen(false)}
                icon={<Icons.X size={20} style={{ color: '#3E3696' }} />}
                className="flex items-center justify-center hover:bg-white/20"
              />
            </div>
            <div className="py-4 px-3">
              <div className="w-full space-y-2">
                {navigationItems.map((item) => (
                  <Button
                    key={item.key}
                    type="text"
                    block
                    onClick={() => {
                      setActiveTab(item.key);
                      setIsMobileMenuOpen(false); // Auto-close on selection
                    }}
                    className={`text-left justify-start items-center rounded-2xl text-[#10101D] font-semibold py-[20px] px-3 text-sm ${activeTab === item.key ? 'bg-white' : 'bg-transparent hover:bg-white/10'
                      }`}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile Overlay Backdrop (Closes menu when clicking outside sidebar) */}
          {isMobileMenuOpen && (
            <button
              type="button"
              className="absolute inset-0 bg-black/20 z-10 md:hidden border-none cursor-default"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Close menu"
            />
          )}

          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden w-full">
            {/* Header */}
            <div className="bg-white px-6  flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {/* Mobile Menu Toggle Button */}
                  <Button
                    type="text"
                    icon={<Icons.Menu size={20} />}
                    className="md:hidden flex items-center justify-center p-0 h-8 w-8"
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  />
                </div>
                {!asPage && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="p-2 -mt-[13px] -ml-[8px] text-[#6F6D8A] font-semibold text-lg cursor-pointer rounded-lg transition-colors duration-200 bg-transparent border-none"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Content Area */}
            <div
              className="flex-1 p-6 bg-white overflow-hidden flex flex-col min-h-0"
            >
              <div className="w-full max-w-full flex-1 flex flex-col min-h-0 overflow-hidden">
                {activeTab === 'overview' && (

                  <>
                    <div className="flex items-center gap-3 mb-3">
                      <h1 className="m-0 text-[22px] font-semibold text-[#10101D]">Overview</h1>

                    </div>
                    <Card className="bg-[#F6F6FD] border-none rounded-2xl ">
                      {/* Profile Header */}
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-white shadow-lg">
                          {profileData?.basic_info?.profile_pic?.trim() ? (
                            <>
                              <img
                                src={`data:image/jpeg;base64,${profileData.basic_info.profile_pic}`}
                                alt={profileData?.basic_info?.name || "Profile"}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                  e.target?.nextElementSibling?.style && (e.target.nextElementSibling.style.display = 'flex');
                                }}
                              />
                              <div
                                className="w-full h-full flex items-center justify-center text-white text-2xl font-bold"
                                style={{
                                  backgroundColor: "rgb(0, 91, 161)",
                                  display: 'none'
                                }}
                              >
                                {getInitials(profileData?.basic_info?.name || localStorage.getItem('user_name') || "User")}
                              </div>
                            </>
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center text-white text-2xl font-bold"
                              style={{ backgroundColor: "rgb(0, 91, 161)" }}
                            >
                              {getInitials(profileData?.basic_info?.name || localStorage.getItem('user_name') || "User")}
                            </div>
                          )}
                        </div>
                        <div className="flex-1 mt-2 ">
                          <div className="text-xl font-semibold text-[#26215B] ">
                            {profileData?.basic_info?.name || ""}
                          </div>
                          <div className="text-[#26215B] text-sm ">User</div>
                        </div>
                      </div>

                      {/* Divider Line */}
                      <div className="border-t border-gray-200 my-3"></div>

                      {/* Info Row */}
                      <div className="grid grid-cols-3 gap-8 mb-0">
                        {/* Email */}
                        <div>
                          <p className="text-xs text-[#3C3B69] mb-1">Email</p>
                          <p className="text-sm font-medium text-[#26215B]">
                            {profileData?.basic_info?.email || ""}
                          </p>
                        </div>

                        {/* Organization */}
                        <div>
                          <p className="text-xs text-[#3C3B69] mb-1">Organization</p>
                          <p className="text-sm font-medium text-[#26215B]">
                            {profileData?.basic_info?.organization || ""}
                          </p>
                        </div>

                        {/* Access */}
                        <div>
                          <p className="text-xs text-[#3C3B69] mb-1">Access</p>
                          <div className="flex gap-1">
                            <span className="p-1 bg-[#EAE8FF] text-[#3C3B69] text-xs font-medium rounded">
                              User
                            </span>
                            {profileData?.is_admin && (
                              <span className="p-1 bg-[#EAE8FF] text-[#3C3B69] text-xs font-medium rounded">
                                Admin
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Divider Line */}
                      <div className="border-t border-gray-200 my-3"></div>
                      {/* Stats Row */}
                      <div className="mt-4">
                        <Row gutter={[16, 16]}>
                          {/* On mobile, take full width. On desktop, take 14/24 width */}
                          <Col xs={24} md={14}>
                            {/* grid-cols-2: 2 items per row on mobile 
          md:grid-cols-4: 4 items per row on desktop 
      */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              <div className="text-center p-2 bg-white/50 rounded-xl md:bg-transparent">
                                <p className="text-xs text-gray-500 mb-1">Teams</p>
                                <p className="text-[18px] font-semibold text-[#3C3B69] whitespace-nowrap">
                                  {profileData?.teams?.length || 0}
                                </p>
                              </div>
                              <div className="text-center p-2 bg-white/50 rounded-xl md:bg-transparent">
                                <p className="text-xs text-gray-500 mb-1">Owned</p>
                                <p className="text-[18px] font-semibold text-[#3C3B69] whitespace-nowrap">
                                  {profileData?.teams_owned?.length || 0}
                                </p>
                              </div>
                              <div className="text-center p-2 bg-white/50 rounded-xl md:bg-transparent">
                                <p className="text-xs text-gray-500 mb-1">Roles</p>
                                <p className="text-[18px] font-semibold text-[#3C3B69] whitespace-nowrap">
                                  {profileData?.all_roles?.length || 0}
                                </p>
                              </div>
                              <div className="text-center p-2 bg-white/50 rounded-xl md:bg-transparent">
                                <p className="text-xs text-gray-500 mb-1">Agents</p>
                                <p className="text-[18px] font-semibold text-[#3C3B69] whitespace-nowrap">
                                  {profileData?.agents?.length || 0}
                                </p>
                              </div>
                            </div>
                          </Col>
                        </Row>
                      </div>
                    </Card>
                  </>
                )}

                {activeTab === 'roles' && (
                  <>
                    <div className="flex items-center gap-3 mb-6">
                      <h1 className="m-0 text-[22px] font-semibold text-[#10101D]">Roles</h1>
                      <Tag
                        className="bg-[#EAE8FF] text-[#26215B] rounded-2xl text-xs font-semibold border-none "
                      >
                        {profileData?.all_roles?.length || 0} Roles
                      </Tag>
                    </div>

                    <div className="bg-[#F6F6FD] rounded-2xl px-6 py-4 border-none">
                      <div className="mb-1 font-medium text-[#3C3B69] text-base"> Roles</div>
                      <Space wrap size="small">
                        {profileData?.all_roles?.map((role) => (
                          <Tag
                            key={role}
                            className="bg-[#EAE8FF] text-[#10101D] border-none rounded-sm text-xs font-semibold  cursor-default"
                          >
                            {role}
                          </Tag>
                        ))}
                      </Space>
                    </div>
                  </>
                )}

                {activeTab === 'teams' && (
                  <>


                    <div className="flex items-center gap-3 mb-6 flex-shrink-0">
                      <h1 className="m-0 text-[22px] font-semibold text-[#10101D]">Teams</h1>
                      <Tag
                        className="bg-[#EAE8FF] text-[#26215B] rounded-2xl text-xs font-semibold border-none  text-center"
                      >
                        {profileData?.teams?.length || 0} Teams
                      </Tag>
                    </div>

                    <div className="flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
                      <Table
                        dataSource={profileData?.teams?.map((team, index) => ({
                          key: team?.team_id || index,
                          sno: index + 1,
                          teamName: team?.team_name || 'Unnamed Team',
                          roles: team?.roles || [],
                          isOwner: profileData?.teams_owned?.some(
                            (owned) => owned?.team_id === team?.team_id
                          )
                        })) || []}
                        pagination={false}
                        size="small"
                        className="[&_.ant-table-tbody>tr>td]:border-[#DEE4EE] [&_.ant-table-thead>tr>th]:border-none [&_.ant-table-thead>tr>th]:border-r-0 [&_.ant-table-thead>tr>th]:border-l-0"
                        components={{
                          header: {
                            cell: TeamsTableHeaderCell
                          }
                        }}
                      >
                        <Table.Column
                          title="S.No."
                          dataIndex="sno"
                          key="sno"
                          width={80}
                          render={(sno) => (
                            <Typography.Text style={{ fontWeight: 500, color: "#26215B", fontSize: "16px" }}>
                              {sno}
                            </Typography.Text>
                          )}
                        />
                        <Table.Column
                          title="Teams"
                          dataIndex="teamName"
                          key="teamName"
                          width={200}
                          render={(teamName, record) => (
                            <div>
                              <Typography.Text style={{ fontWeight: 500, color: "#26215B", fontSize: "16px" }}>
                                {teamName}
                              </Typography.Text>
                              {record.isOwner && (

                                <Tag
                                  className="bg-[#EAE8FF] ml-2 text-[#10101D] border-none rounded-sm  text-xs font-semibold  cursor-default"
                                >
                                  Owner
                                </Tag>


                              )}
                            </div>
                          )}
                        />
                        <Table.Column
                          title="Roles Assigned"
                          dataIndex="roles"
                          key="roles"
                          render={(roles) => (
                            <Space wrap>
                              {roles.map((role) => (
                                <Tag
                                  key={role}
                                  className="bg-[#EAE8FF] text-[#10101D] border-none rounded-sm  text-xs font-semibold  cursor-default"
                                >
                                  {role}
                                </Tag>
                              ))}
                            </Space>
                          )}
                        />
                      </Table>
                    </div>


                  </>
                )}

                {activeTab === 'agents' && (
                  <>
                    <div className="flex items-center gap-3 mb-6 flex-shrink-0">
                      <h1 className="m-0 text-[22px] font-semibold text-[#10101D]">Agents</h1>
                      <Tag
                        className="bg-[#EAE8FF] text-[#26215B] rounded-2xl text-xs font-semibold border-none  text-center"
                      >
                        {profileData?.agents?.length || 0} Agents
                      </Tag>
                    </div>

                    <div className="flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
                      <Table
                        dataSource={profileData?.agents?.map((agent, index) => ({
                          key: agent?.agent_id || index,
                          sno: index + 1,
                          agentName: agent?.agent_name || 'Unnamed Agent',
                          roles: agent?.roles || [],
                          category: agent?.category || '',
                          agentScope: agent?.agentScope || ''
                        })) || []}
                        pagination={false}
                        size="small"
                        className="[&_.ant-table-tbody>tr>td]:border-[#DEE4EE] [&_.ant-table-thead>tr>th]:border-none [&_.ant-table-thead>tr>th]:border-r-0 [&_.ant-table-thead>tr>th]:border-l-0"
                        components={{
                          header: {
                            cell: AgentsTableHeaderCell
                          }
                        }}
                      >
                        <Table.Column
                          title="S.No."
                          dataIndex="sno"
                          key="sno"
                          width={80}
                          render={(sno) => (
                            <Typography.Text style={{ fontWeight: 500, color: "#26215B", fontSize: "16px" }}>
                              {sno}
                            </Typography.Text>
                          )}
                        />
                        <Table.Column
                          title="Agents"
                          dataIndex="agentName"
                          key="agentName"
                          width={250}
                          render={(agentName, record) => (
                            <div>
                              <Typography.Text style={{ fontWeight: 500, color: "#26215B", fontSize: "16px" }}>
                                {agentName}

                              </Typography.Text>

                              {record.agentScope?.toLowerCase() === "workspace" && (
                                <Tag
                                  className="bg-[#EAE8FF] ml-2 text-[#10101D] border-none rounded-sm  text-xs font-semibold  cursor-default"
                                >
                                  Workspace
                                </Tag>
                              )}
                              {record.agentScope?.toLowerCase() === "hybrid" && (
                                <>
                                  <Tag
                                    className="bg-[#EAE8FF] ml-2 text-[#10101D] border-none rounded-sm  text-xs font-semibold  cursor-default"
                                  >
                                    Chat
                                  </Tag>
                                  <Tag
                                    className="bg-[#EAE8FF] ml-2 text-[#10101D] border-none rounded-sm  text-xs font-semibold  cursor-default"
                                  >
                                    Workspace
                                  </Tag>
                                </>
                              )}
                              {record.category && (
                                <div>
                                  <Typography.Text
                                    type="secondary"
                                    className="text-xs"
                                  >
                                    {record.category}
                                  </Typography.Text>
                                </div>
                              )}
                            </div>
                          )}
                        />
                        <Table.Column
                          title="Roles Assigned"
                          dataIndex="roles"
                          key="roles"
                          render={(roles) => (
                            <Space wrap>
                              {roles.map((role) => (
                                <Tag
                                  key={role}
                                  className="bg-[#EAE8FF] text-[#10101D] border-none rounded-sm  text-xs font-semibold  cursor-default"
                                >
                                  {role}
                                </Tag>
                              ))}
                            </Space>
                          )}
                        />
                      </Table>
                    </div>


                  </>
                )}

                {activeTab === 'tickets' && (
                  <TicketsTabContent
                    profileData={profileData}
                    ticketSearch={ticketSearch}
                    setTicketSearch={setTicketSearch}
                    ticketPage={ticketPage}
                    setTicketPage={setTicketPage}
                    expandedDesc={expandedDesc}
                    toggleDescExpand={toggleDescExpand}
                  />
                )}

                {activeTab === 'files' && (
                  <ProfileFilesTab />
                )}

                {activeTab === "usage report" && (
                  <div className="flex flex-col h-full min-h-0 gap-3">
                    <h1 className="m-0 text-sm font-semibold text-[#10101D] flex-shrink-0">
                      Your Usage Report
                    </h1>
                    <div className="flex gap-2 flex-1 min-h-0">
                      {/* Left: Filter Panel */}
                      <div className="flex-1 min-w-0 bg-white rounded-2xl border border-[#DEE4EE] overflow-hidden flex flex-col h-full">
                        <div className="flex-1 overflow-y-auto p-3">
                          <Tabs
                            activeKey={creditTab}
                            onChange={setCreditTab}
                            items={[
                              {
                                key: 'individual',
                                label: (
                                  <span className={`font-normal text-xs ${creditTab === 'individual' ? 'text-[#26215B]' : 'text-gray-500'}`}>
                                    Your Usage
                                  </span>
                                ),
                                children: individualOptions.length > 0 ? (
                                  <DurationSelector
                                    teamOptions={individualOptions}
                                    selectedTeam={selectedTeam}
                                    setSelectedTeam={setSelectedTeam}
                                    durationType={durationType}
                                    setDurationType={setDurationType}
                                    selectedPeriod={selectedPeriod}
                                    setSelectedPeriod={setSelectedPeriod}
                                    dateRange={dateRange}
                                    setDateRange={setDateRange}
                                    isDownloading={isDownloading}
                                    handleDownloadReport={handleDownloadReport}
                                    creditTab={creditTab}
                                  />
                                ) : (
                                  <div className="text-center py-10">
                                    <Text type="secondary">No teams available for individual reports.</Text>
                                  </div>
                                )
                              },
                              {
                                key: 'team',
                                label: (
                                  <span className={`font-normal text-xs ${creditTab === 'team' ? 'text-[#26215B]' : 'text-gray-500'}`}>
                                    Teams Usage
                                  </span>
                                ),
                                children: teamOptions.length > 0 ? (
                                  <DurationSelector
                                    teamOptions={teamOptions}
                                    selectedTeam={selectedTeam}
                                    setSelectedTeam={setSelectedTeam}
                                    durationType={durationType}
                                    setDurationType={setDurationType}
                                    selectedPeriod={selectedPeriod}
                                    setSelectedPeriod={setSelectedPeriod}
                                    dateRange={dateRange}
                                    setDateRange={setDateRange}
                                    isDownloading={isDownloading}
                                    handleDownloadReport={handleDownloadReport}
                                    creditTab={creditTab}
                                  />
                                ) : (
                                  <div className="text-center py-10">
                                    <Text type="secondary">You do not own any teams.</Text>
                                  </div>
                                )
                              }
                            ]}
                          />
                          <style>{`
                        .ant-tabs-tab-active .ant-tabs-tab-btn { color: #26215B !important; }
                        .ant-tabs-ink-bar { background: #26215B !important; height: 3px !important; border-radius: 2px; }
                      `}</style>
                        </div>
                      </div>

                      {/* Right: Data Panel */}
                      <div className="flex-1 min-w-0 bg-white rounded-2xl border border-[#DEE4EE] flex flex-col overflow-hidden h-full">
                        {reportTableData ? (() => {
                          // Aggregate by agent: tokens + request count
                          const agentMap = {};
                          reportTableData.forEach(row => {
                            const key = row.agent_name || 'Unknown';
                            if (!agentMap[key]) agentMap[key] = { agent: key, tokens: 0, requests: 0, cost: 0 };
                            agentMap[key].tokens += row.total_tokens || 0;
                            agentMap[key].cost += row.total_token_cost || 0;
                            agentMap[key].requests += 1;
                          });
                          const agentRows = Object.values(agentMap).sort((a, b) => b.tokens - a.tokens);

                          const tokenColors = ['#E74C3C', '#E67E22', '#27AE60', '#2980B9', '#8E44AD', '#16A085'];
                          const getTokenColor = (i) => tokenColors[i % tokenColors.length];

                          const handlePanelDownload = () => {
                            const groupedData = groupUsageData(reportTableData);
                            const excelRows = buildExcelRows(groupedData);
                            const worksheet = buildExcelWorksheet(excelRows);
                            const workbook = XLSX.utils.book_new();
                            XLSX.utils.book_append_sheet(workbook, worksheet, 'Usage Report');
                            XLSX.writeFile(workbook, 'Usage_Report.xlsx', { cellStyles: true, bookType: 'xlsx' });
                          };

                          return (
                            <>
                              {/* Panel header */}
                              <div className="flex items-center justify-between px-3 py-3 border-b border-[#DEE4EE] flex-shrink-0">
                                <span className="text-sm font-semibold text-[#10101D]">Tokens Usage by Agent</span>
                                <div className="flex items-center gap-3">
                                  {/* View toggle pill */}
                                  <div className="flex items-center gap-1 px-2 py-1.5 rounded-full border border-[#DEE4EE] bg-white">
                                    <span className="text-xs text-[#717196] px-1 whitespace-nowrap">View by</span>
                                    <button
                                      type="button"
                                      onClick={() => setReportViewMode('chart')}
                                      className={`p-1.5 rounded-lg border-none cursor-pointer transition-colors ${reportViewMode === 'chart' ? 'bg-[#EAE8FF] text-[#5C53C0]' : 'bg-[#F6F6FD] text-[#717196]'}`}
                                      title="Chart view"
                                    >
                                      <svg width="14" height="14" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path fillRule="evenodd" clipRule="evenodd" d="M0.833333 0C1.29357 0 1.66667 0.373096 1.66667 0.833333V14.1667C1.66667 14.3877 1.75446 14.5996 1.91074 14.7559C2.06702 14.9122 2.27899 15 2.5 15H15.8333C16.2936 15 16.6667 15.3731 16.6667 15.8333C16.6667 16.2936 16.2936 16.6667 15.8333 16.6667H2.5C1.83696 16.6667 1.20107 16.4033 0.732233 15.9344C0.263392 15.4656 0 14.8297 0 14.1667V0.833333C0 0.373096 0.373096 0 0.833333 0Z" fill="#3C3394" />
                                        <path fillRule="evenodd" clipRule="evenodd" d="M3.33333 7.5C3.33333 7.03976 3.70643 6.66667 4.16667 6.66667H10.8333C11.2936 6.66667 11.6667 7.03976 11.6667 7.5C11.6667 7.96024 11.2936 8.33333 10.8333 8.33333H4.16667C3.70643 8.33333 3.33333 7.96024 3.33333 7.5Z" fill="#3C3394" />
                                        <path fillRule="evenodd" clipRule="evenodd" d="M3.33333 11.6667C3.33333 11.2064 3.70643 10.8333 4.16667 10.8333H14.1667C14.6269 10.8333 15 11.2064 15 11.6667C15 12.1269 14.6269 12.5 14.1667 12.5H4.16667C3.70643 12.5 3.33333 12.1269 3.33333 11.6667Z" fill="#3C3394" />
                                        <path fillRule="evenodd" clipRule="evenodd" d="M3.33333 3.33333C3.33333 2.8731 3.70643 2.5 4.16667 2.5H6.66667C7.1269 2.5 7.5 2.8731 7.5 3.33333C7.5 3.79357 7.1269 4.16667 6.66667 4.16667H4.16667C3.70643 4.16667 3.33333 3.79357 3.33333 3.33333Z" fill="#3C3394" />
                                      </svg>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setReportViewMode('table')}
                                      className={`p-1.5 rounded-lg border-none cursor-pointer transition-colors ${reportViewMode === 'table' ? 'bg-[#EAE8FF] text-[#5C53C0]' : 'bg-[#F6F6FD] text-[#717196]'}`}
                                      title="Table view"
                                    >
                                      <svg width="14" height="14" viewBox="0 0 17 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M0.841471 0C1.30171 0 1.6748 0.373096 1.6748 0.833333C1.6748 1.29357 1.30171 1.66667 0.841471 1.66667H0.833333C0.373096 1.66667 0 1.29357 0 0.833333C0 0.373096 0.373096 0 0.833333 0H0.841471Z" fill="#3C3394" />
                                        <path d="M0.841471 5.83333C1.30171 5.83333 1.6748 6.20643 1.6748 6.66667C1.6748 7.1269 1.30171 7.5 0.841471 7.5H0.833333C0.373096 7.5 0 7.1269 0 6.66667C0 6.20643 0.373096 5.83333 0.833333 5.83333H0.841471Z" fill="#3C3394" />
                                        <path d="M0.841471 11.6667C1.30171 11.6667 1.6748 12.0398 1.6748 12.5C1.6748 12.9602 1.30171 13.3333 0.841471 13.3333H0.833333C0.373096 13.3333 0 12.9602 0 12.5C0 12.0398 0.373096 11.6667 0.833333 11.6667H0.841471Z" fill="#3C3394" />
                                        <path d="M15.8333 0C16.2936 0 16.6667 0.373096 16.6667 0.833333C16.6667 1.29357 16.2936 1.66667 15.8333 1.66667H5C4.53976 1.66667 4.16667 1.29357 4.16667 0.833333C4.16667 0.373096 4.53976 0 5 0H15.8333Z" fill="#3C3394" />
                                        <path d="M15.8333 5.83333C16.2936 5.83333 16.6667 6.20643 16.6667 6.66667C16.6667 7.1269 16.2936 7.5 15.8333 7.5H5C4.53976 7.5 4.16667 7.1269 4.16667 6.66667C4.16667 6.20643 4.53976 5.83333 5 5.83333H15.8333Z" fill="#3C3394" />
                                        <path d="M15.8333 11.6667C16.2936 11.6667 16.6667 12.0398 16.6667 12.5C16.6667 12.9602 16.2936 13.3333 15.8333 13.3333H5C4.53976 13.3333 4.16667 12.9602 4.16667 12.5C4.16667 12.0398 4.53976 11.6667 5 11.6667H15.8333Z" fill="#3C3394" />
                                      </svg>
                                    </button>
                                  </div>
                                  {/* Spacing/Zoom controls */}
                                  {reportViewMode === 'chart' && (
                                    <div className="flex items-center gap-1 px-2 py-1.5 rounded-full border border-[#DEE4EE] bg-white ml-2">
                                      <span className="text-xs text-[#717196] px-1 whitespace-nowrap">Zoom</span>
                                      <button
                                        type="button"
                                        onClick={() => setChartSpacing(prev => Math.min(prev + 10, 150))}
                                        className="p-1 rounded bg-[#F6F6FD] text-[#5C53C0] border-none cursor-pointer hover:bg-[#EAE8FF] transition-colors flex items-center justify-center w-6 h-6"
                                        title="Increase spacing"
                                      >
                                        <Icons.Plus size={14} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setChartSpacing(prev => Math.max(prev - 10, 30))}
                                        className="p-1 rounded bg-[#F6F6FD] text-[#5C53C0] border-none cursor-pointer hover:bg-[#EAE8FF] transition-colors flex items-center justify-center w-6 h-6"
                                        title="Decrease spacing"
                                      >
                                        <Icons.Minus size={14} />
                                      </button>
                                    </div>
                                  )}
                                  {/* Download button */}
                                  <button
                                    type="button"
                                    onClick={handlePanelDownload}
                                    className="flex items-center gap-1.5 text-[#5C53C0] text-xs font-bold cursor-pointer bg-transparent border-none hover:text-[#3E3696] transition-colors"
                                  >
                                    <svg width="14" height="14" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                                      <path d="M6 8.68125C5.9 8.68125 5.80625 8.66563 5.71875 8.63438C5.63125 8.60313 5.55 8.55 5.475 8.475L2.775 5.775C2.625 5.625 2.55313 5.45 2.55938 5.25C2.56563 5.05 2.6375 4.875 2.775 4.725C2.925 4.575 3.10313 4.49688 3.30938 4.49063C3.51563 4.48438 3.69375 4.55625 3.84375 4.70625L5.25 6.1125V0.75C5.25 0.5375 5.32188 0.359375 5.46563 0.215625C5.60938 0.071875 5.7875 0 6 0C6.2125 0 6.39063 0.071875 6.53438 0.215625C6.67813 0.359375 6.75 0.5375 6.75 0.75V6.1125L8.15625 4.70625C8.30625 4.55625 8.48438 4.48438 8.69063 4.49063C8.89688 4.49688 9.075 4.575 9.225 4.725C9.3625 4.875 9.43438 5.05 9.44063 5.25C9.44688 5.45 9.375 5.625 9.225 5.775L6.525 8.475C6.45 8.55 6.36875 8.60313 6.28125 8.63438C6.19375 8.66563 6.1 8.68125 6 8.68125ZM1.5 12C1.0875 12 0.734375 11.8531 0.440625 11.5594C0.146875 11.2656 0 10.9125 0 10.5V9C0 8.7875 0.071875 8.60938 0.215625 8.46563C0.359375 8.32188 0.5375 8.25 0.75 8.25C0.9625 8.25 1.14063 8.32188 1.28438 8.46563C1.42813 8.60938 1.5 8.7875 1.5 9V10.5H10.5V9C10.5 8.7875 10.5719 8.60938 10.7156 8.46563C10.8594 8.32188 11.0375 8.25 11.25 8.25C11.4625 8.25 11.6406 8.32188 11.7844 8.46563C11.9281 8.60938 12 8.7875 12 9V10.5C12 10.9125 11.8531 11.2656 11.5594 11.5594C11.2656 11.8531 10.9125 12 10.5 12H1.5Z" fill="#3C3394" />
                                    </svg>
                                    Download
                                  </button>
                                </div>
                              </div>

                              {reportViewMode === 'table' ? (
                                <div className="flex-1 overflow-auto">
                                  <table className="w-full text-sm border-collapse">
                                    <thead>
                                      <tr className="border-b border-[#DEE4EE]">
                                        <th className="text-left px-5 py-2.5 text-xs font-medium text-[#717196]">Agent</th>
                                        <th className="text-right px-5 py-2.5 text-xs font-medium text-[#717196]">Tokens Used</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {agentRows.map((row, i) => (
                                        <tr key={row.agent} className="border-b border-[#F0F0F0] last:border-b-0 hover:bg-[#FAFAFA] transition-colors">
                                          <td className="px-5 py-3 text-[#10101D] text-sm">{row.agent}</td>
                                          <td className="px-5 py-3 text-right text-sm font-semibold" style={{ color: getTokenColor(i) }}>
                                            {row.tokens.toLocaleString()}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <div className="flex-1 overflow-auto p-4 relative">
                                  <span className="absolute top-4 right-6 text-xs text-[#717196]">Unit: $</span>
                                  <div style={{ height: `${Math.max(agentRows.length * chartSpacing, 400)}px` }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                      <BarChart
                                        data={agentRows}
                                        layout="vertical"
                                        margin={{ top: 20, right: 100, left: 20, bottom: 20 }}
                                      >
                                        <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" horizontal={false} />
                                        <XAxis
                                          type="number"
                                          tick={{ fontSize: 10, fill: '#717196' }}
                                          tickFormatter={v => v.toLocaleString()}
                                          axisLine={true}
                                          tickLine={true}
                                          tickCount={8}
                                        />
                                        <YAxis
                                          type="category"
                                          dataKey="agent"
                                          tick={{ fontSize: 11, fill: '#10101D' }}
                                          width={180}
                                          axisLine={true}
                                          tickLine={true}
                                        />
                                        <RechartsTooltip content={renderAgentTokenTooltip} />
                                        <Legend
                                          verticalAlign="bottom"
                                          formatter={() => 'Token Usage'}
                                          iconType="square"
                                          iconSize={12}
                                          wrapperStyle={{ fontSize: 12, color: '#10101D', paddingTop: 20 }}
                                        />
                                        <Bar dataKey="tokens" fill="#5C53C0" radius={[0, 4, 4, 0]} barSize={22} name="Token Usage">
                                          <LabelList
                                            dataKey="tokens"
                                            position="right"
                                            formatter={v => v.toLocaleString()}
                                            style={{ fontSize: 11, fill: '#10101D', fontWeight: 500 }}
                                          />
                                        </Bar>
                                      </BarChart>
                                    </ResponsiveContainer>
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })() : (
                          <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                            <Icons.BarChart2 size={40} className="text-[#C5C3E8]" />
                            <p className="m-0 text-sm font-medium text-[#717196]">Select filters and download to view report</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="flex justify-center items-center py-20">
        <Text type="secondary">No profile data available.</Text>
      </div>
    );
  })();

  return (
    <>
      {/* Trigger button - only show when not externally controlled and not page mode */}
      {!isControlled && !asPage && (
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
          <User className="w-4 h-4 mr-2" style={{ color: '#3E3696' }} />
          Account
        </Button>
      )}

      {asPage ? (
        <div className="h-full flex flex-col overflow-hidden relative bg-[#F6F6FD]">
          <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 z-10" />
          <div className="w-full px-4 pt-2  flex-shrink-0">
            <div className="text-xl font-medium text-[#10101D]">Account</div>
            <div className="text-xs mt-1.5 font-medium text-[#717196]">
              Manage your profile, teams, agents and usage
            </div>
          </div>
          <div className="flex-1 m-4 overflow-hidden">
            {contentBody}
          </div>
        </div>
      ) : (
        <Modal
          open={modalOpen}
          onCancel={handleCancel}
          footer={null}
          width={800}
          closable={false}
          destroyOnHidden={true}
          centered
          styles={{
            content: {
              borderRadius: '16px',
              overflow: 'hidden',
              boxShadow: '0 20px 60px -10px rgba(0, 0, 0, 0.15)',
              padding: 0
            }
          }}
        >
          {contentBody}
        </Modal>
      )}

      <TicketsModal
        isTicketModalVisible={isTicketModalVisible}
        setIsTicketModalVisible={setIsTicketModalVisible}
        profileData={profileData}
      />
    </>
  );
};

UserProfileDashboard.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
  asPage: PropTypes.bool,
};

export default UserProfileDashboard;