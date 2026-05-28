import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Select, DatePicker, Button, Table } from 'antd';
import { DownloadOutlined, ExpandOutlined } from '@ant-design/icons';

const { RangePicker } = DatePicker;

/**
 * Chart Skeleton Component
 * Placeholder for actual chart implementation
 */
const ChartSkeleton = ({ height = '200px', title }) => {
    return (
        <div className="w-full" style={{ height }}>
            <div className="flex items-center justify-center h-full bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
                <div className="text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    <p className="mt-2 text-sm text-gray-500">{title || 'Chart Placeholder'}</p>
                    <p className="text-xs text-gray-400">Integrate chart library here</p>
                </div>
            </div>
        </div>
    );
};

ChartSkeleton.propTypes = {
    height: PropTypes.string,
    title: PropTypes.string,
};

/**
 * Observability Reports Page
 * Displays analytics and metrics for monitoring token usage across the organization
 */
const ObservabilityReports = () => {
    const [graphType, setGraphType] = useState('Bar');

    // Demo KPI data - Replace with API call
    const kpiData = [
        { title: 'Total Users', value: '44', icon: 'users' },
        { title: 'Organisations', value: '5', icon: 'organization' },
        { title: 'Active Teams', value: '25', icon: 'teams' },
        { title: 'Sessions Today', value: '0', icon: 'sessions' },
        { title: 'Active Agents', value: '31', icon: 'agents' }
    ];

    // Demo table data for Most Active Teams
    const mostActiveTeamsColumns = [
        { title: 'Team', dataIndex: 'team', key: 'team' },
        { title: 'Organisation', dataIndex: 'organisation', key: 'organisation' },
        { title: '#Sessions', dataIndex: 'sessions', key: 'sessions' },
        { title: '#Unique Users', dataIndex: 'uniqueUsers', key: 'uniqueUsers' }
    ];

    const mostActiveTeamsData = [
        { key: '1', team: 'DE SL Team', organisation: 'Yash', sessions: 38, uniqueUsers: 6 },
        { key: '2', team: 'American AI Dev Team', organisation: 'Yash', sessions: 9, uniqueUsers: 2 },
        { key: '3', team: 'Baxter AI Dev Team', organisation: 'Yash', sessions: 5, uniqueUsers: 1 },
        { key: '4', team: 'AI SL Team', organisation: 'Yash', sessions: 5, uniqueUsers: 1 }
    ];

    // Demo table data for Token Usage by Organisation
    const tokenUsageByOrgColumns = [
        { title: 'Organisation(s)', dataIndex: 'organisation', key: 'organisation' },
        { title: 'Total Tokens ($)', dataIndex: 'totalTokens', key: 'totalTokens', align: 'right' }
    ];

    const tokenUsageByOrgData = [
        { key: '1', organisation: 'Yash', totalTokens: '$38,29,071' },
        { key: '2', organisation: 'John Deere', totalTokens: '$37,29,075' }
    ];


    return (
        <div className="relative">
            {/* Gradient Line at Top - full width */}
            <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 z-10"></div>

            <div className="h-screen overflow-auto bg-[#f6f6fb]">
                <div className="p-3 max-w-[1400px] mx-auto">
                    {/* Header Section */}
                    <div className="mb-6">
                        <h1 className="text-2xl font-bold text-[#3E3696]">Observability Reports</h1>
                        <p className="text-sm font-medium text-[#717196] mt-1">Monitor and Analyze Token Usage across Organisation</p>
                    </div>

                    {/* Filter Section */}
                    <div className="mb-6 border-2 border-white bg-[#EAE8FF] transition-all rounded-xl px-3 py-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-[#26215B]">Filter</span>
                            </div>

                            {/* Graph Type Filter */}
                            <div className="flex-1 min-w-[200px]">
                                {/* Reduced padding to 1px for the thinnest possible border track */}
                                <div className="rounded-[11px] p-[1px] bg-gradient-to-br from-[#DC7CEF] via-[#4495EB] to-[#66CCE5]">
                                    {/* Reduced vertical padding to 0 and restricted max height */}
                                    <div className="bg-white rounded-[10px] px-3 py-0 h-[36px] flex flex-col justify-center">

                                        {/* Label: Reduced text size, height, and eliminated margins */}
                                        <div className="text-[9px] font-semibold text-gray-500 leading-none mb-0 pt-1.5 uppercase tracking-tight">
                                            Graph Type
                                        </div>

                                        <Select
                                            showSearch
                                            placeholder="Select graph type"
                                            value={graphType}
                                            onChange={setGraphType}
                                            variant="borderless"
                                            /* FORCEFUL OVERRIDES:
                                               1. Set selector height to 18px
                                               2. Set line-height of text to 18px
                                               3. Forced padding to 0
                                            */
                                            className="w-full 
                                                [&_.ant-select-selector]:!h-[18px] 
                                                [&_.ant-select-selector]:!min-h-[18px] 
                                                [&_.ant-select-selector]:!py-0 
                                                [&_.ant-select-selector]:!px-0 
                                                [&_.ant-select-selection-item]:!leading-[18px] 
                                                [&_.ant-select-selection-placeholder]:!leading-[18px] 
                                                [&_.ant-select-selection-search]:!top-0"
                                            options={[
                                                { value: 'Bar', label: 'Bar' },
                                                { value: 'Line', label: 'Line' },
                                                { value: 'Pie', label: 'Pie' }
                                            ]}
                                            filterOption={(input, option) =>
                                                option?.label?.toLowerCase().includes(input.toLowerCase())
                                            }
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Frequency Filter */}
                            <div className="border rounded p-1"> {/* Reduced padding to 1px */}
                                <div className="space-y-0"> {/* Reduced vertical padding to 0 */}
                                    <label className="text-xs font-medium leading-none mb-0 block max-h-4"> {/* Reduced text size, height, and eliminated margins */}
                                        Frequency
                                    </label>
                                    <Select
                                        showSearch
                                        placeholder="Select frequency"
                                        className="w-full"
                                        style={{
                                            fontSize: '12px',
                                            minHeight: '24px',
                                            height: '24px'
                                        }}
                                        size="small"
                                        options={[
                                            { value: 'Daily', label: 'Daily' },
                                            { value: 'Weekly', label: 'Weekly' },
                                            { value: 'Monthly', label: 'Monthly' },
                                            { value: 'Custom', label: 'Custom' }
                                        ]}
                                        filterOption={(input, option) =>
                                            option?.label?.toLowerCase().includes(input.toLowerCase())
                                        }
                                    />
                                </div>
                            </div>

                            {/* Date Range Filter */}
                            <div className="border rounded p-1"> {/* Reduced padding to 1px */}
                                <div className="space-y-0"> {/* Reduced vertical padding to 0 */}
                                    <label className="text-xs font-medium leading-none mb-0 block max-h-4"> {/* Reduced text size, height, and eliminated margins */}
                                        Date Range
                                    </label>
                                    <RangePicker
                                        placeholder={['Start Date', 'End Date']}
                                        className="w-full"
                                        style={{
                                            fontSize: '12px',
                                            minHeight: '24px',
                                            height: '24px'
                                        }}
                                        size="small"
                                    />
                                </div>
                            </div>

                            {/* Clear Filter Button */}
                            <Button
                                type="primary"
                                className="bg-[#5C53C0] hover:bg-[#4a4399] border-[#5C53C0] rounded-2xl font-semibold"
                                style={{ backgroundColor: '#5C53C0', borderColor: '#5C53C0' }}
                            >
                                Clear Filter
                            </Button>
                        </div>
                    </div>

                    {/* KPI Cards Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                        {kpiData.map((kpi) => (
                            <div
                                key={kpi.icon}
                                className=" border-2 border-white hover:border-[#DC7CEF] rounded-xl p-1"
                                style={{
                                    background: 'linear-gradient(176.78deg, #FFFFFF 70.54%, rgba(220, 124, 239, 0.9) 150.84%, rgba(102, 204, 229, 0.2) 100.86%)'
                                }}
                            >
                                <div className="text-center">
                                    <div className="text-sm font-medium text-[#3E3696] mb-2">{kpi.title}</div>
                                    <div className="text-3xl font-bold text-[#5C53C0]">{kpi.value}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Charts and Tables Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                        {/* Agent Cost Chart */}
                        <div className=" border-2 border-[#DEE4EE]  transition-all bg-white rounded-xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-base font-semibold text-[#26215B]">Agent Cost</span>
                                <div className="flex gap-2">
                                    <Button icon={<DownloadOutlined />} size="small" className="border-[#DEE4EE]" />
                                    <Button icon={<ExpandOutlined />} size="small" className="border-[#DEE4EE]" />
                                </div>
                            </div>
                            <div className="mb-4">
                                <input
                                    type="text"
                                    placeholder="Search by Team Name"
                                    className="w-full px-3 py-2 border border-[#DEE4EE] rounded-xl text-sm focus:outline-none focus:border-[#5C53C0]"
                                />
                            </div>
                            <ChartSkeleton height="250px" title="Agent Cost Bar Chart" />
                        </div>

                        {/* Tokens Usage by Agent */}
                        <div className=" border-2 border-[#DEE4EE]  transition-all bg-white rounded-xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-base font-semibold text-[#26215B]">Tokens Usage by Agent</span>
                                <div className="flex gap-2">
                                    <Button icon={<DownloadOutlined />} size="small" className="border-[#DEE4EE]" />
                                    <Button icon={<ExpandOutlined />} size="small" className="border-[#DEE4EE]" />
                                </div>
                            </div>
                            <ChartSkeleton height="300px" title="Tokens Usage Scatter Plot" />
                        </div>

                        {/* Most Active Teams */}
                        <div className=" border-2 border-[#DEE4EE]  transition-all bg-white rounded-xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-base font-semibold text-[#26215B]">Most Active Teams</span>
                                <div className="flex gap-2">
                                    <Button icon={<DownloadOutlined />} size="small" className="border-[#DEE4EE]" />
                                    <Button icon={<ExpandOutlined />} size="small" className="border-[#DEE4EE]" />
                                </div>
                            </div>
                            <Table
                                columns={mostActiveTeamsColumns}
                                dataSource={mostActiveTeamsData}
                                pagination={false}
                                size="small"
                            />
                        </div>

                        {/* Top 10 Team by Token Usage */}
                        <div className=" border-2 border-[#DEE4EE]  transition-all bg-white rounded-xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-base font-semibold text-[#26215B]">Top 10 Team by Token Usage</span>
                                <div className="flex gap-2">
                                    <Button icon={<DownloadOutlined />} size="small" className="border-[#DEE4EE]" />
                                    <Button icon={<ExpandOutlined />} size="small" className="border-[#DEE4EE]" />
                                </div>
                            </div>
                            <div className="mb-4">
                                <input
                                    type="text"
                                    placeholder="Search by Team Name"
                                    className="w-full px-3 py-2 border border-[#DEE4EE] rounded-xl text-sm focus:outline-none focus:border-[#5C53C0]"
                                />
                            </div>
                            <ChartSkeleton height="250px" title="Top 10 Teams Horizontal Bar Chart" />
                        </div>

                        {/* Per Team Cost Usage */}
                        <div className=" border-2 border-[#DEE4EE]  transition-all bg-white rounded-xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-base font-semibold text-[#26215B]">Per Team Cost Usage</span>
                                <div className="flex gap-2">
                                    <Button icon={<DownloadOutlined />} size="small" className="border-[#DEE4EE]" />
                                    <Button icon={<ExpandOutlined />} size="small" className="border-[#DEE4EE]" />
                                </div>
                            </div>
                            <div className="mb-4">
                                <input
                                    type="text"
                                    placeholder="Search by Team Name"
                                    className="w-full px-3 py-2 border border-[#DEE4EE] rounded-xl text-sm focus:outline-none focus:border-[#5C53C0]"
                                />
                            </div>
                            <ChartSkeleton height="250px" title="Per Team Cost Horizontal Bar Chart" />
                        </div>

                        {/* Token Usage by Organisation */}
                        <div className=" border-2 border-[#DEE4EE]  transition-all bg-white rounded-xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-base font-semibold text-[#26215B]">Token Usage by Organisation</span>
                                <div className="flex gap-2">
                                    <Button icon={<DownloadOutlined />} size="small" className="border-[#DEE4EE]" />
                                    <Button icon={<ExpandOutlined />} size="small" className="border-[#DEE4EE]" />
                                </div>
                            </div>
                            <Table
                                columns={tokenUsageByOrgColumns}
                                dataSource={tokenUsageByOrgData}
                                pagination={false}
                                size="small"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

ObservabilityReports.propTypes = {};

export default ObservabilityReports;
