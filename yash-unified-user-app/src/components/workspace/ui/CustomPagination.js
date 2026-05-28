import React from 'react';
import PropTypes from 'prop-types';
import { Select, Button } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';

const { Option } = Select;

const CustomPagination = ({
  current,
  total,
  pageSize,
  onChange,
  onPageSizeChange,
  showSizeChanger = true,
  pageSizeOptions = ['05', '10'],
  loading = false,
  className = ''
}) => {
  const totalPages = Math.ceil(total / pageSize);

  const handlePrevious = () => {
    if (current > 1) {
      onChange(current - 1);
    }
  };

  const handleNext = () => {
    if (current < totalPages) {
      onChange(current + 1);
    }
  };

  const handlePageSizeChange = (newPageSize) => {
    onPageSizeChange(Number.parseInt(newPageSize));
  };

  // Do not render the component if there are no records
  if (total === 0) {
    return null;
  }

  return (
    <div className={`flex justify-end items-center gap-3 px-6 pb-4 bg-white rounded-b-lg ${className}`}>
      {/* Left side - Page size selector */}
      <div className="flex items-center gap-2">
        {showSizeChanger && (
          <>
            <span className="text-sm text-[#26215B] font-normal">
              Show
            </span>
            <Select
              value={pageSize.toString()}
              onChange={handlePageSizeChange}
              disabled={loading}
              className='w-[50px] mb-1 [&_.ant-select-selector]:!rounded-2xl [&_.ant-select-selector]:!py-3 [&_.ant-select-selector]:!border-1 [&_.ant-select-selector]:!bg-white [&_.ant-select-selection-item]:!text-[#6F6D8A] [&_.ant-select-arrow]:!flex [&_.ant-select-arrow]:!items-center [&_.ant-select-arrow]:!pt-2'
              size="small"
            >
              {pageSizeOptions.map(size => (
                <Option key={size} value={size}>
                  {size}
                </Option>
              ))}
            </Select>
          </>
        )}
      </div>

      {/* Right side - Navigation and page info */}
      <div className="flex items-center gap-3">
        {/* Previous button */}
        <Button
          type="text"
          icon={<LeftOutlined className='w-2 h-2 mt-1.5 font-semibold' />}
          onClick={handlePrevious}
          disabled={current <= 1 || loading}
          className={`
           bg-white border border-[#DEE4EE] rounded-xl w-6 h-[28px] flex items-center justify-center
            ${current <= 1 || loading
              ? 'text-gray-300 bg-gray-50 cursor-not-allowed'
              : 'text-gray-700 bg-white hover:bg-gray-50'
            }
          `}
        />

        {/* Page info */}
        <span className="text-sm font-normal text-[#26215B] ">
          Page {current} of {totalPages}
        </span>

        {/* Next button */}
        <Button
          type="text"
          icon={<RightOutlined className='w-2 h-2 mt-1.5 font-semibold' />}
          onClick={handleNext}
          disabled={current >= totalPages || loading}
          className={`
           bg-white border border-[#DEE4EE] rounded-xl w-6 h-[28px] flex items-center justify-center
            ${current >= totalPages || loading
              ? 'text-gray-300 bg-gray-50 cursor-not-allowed'
              : 'text-gray-700 bg-white hover:bg-gray-50'
            }
          `}
        />
      </div>
    </div>
  );
};

CustomPagination.propTypes = {
  current: PropTypes.number,
  total: PropTypes.number,
  pageSize: PropTypes.number,
  onChange: PropTypes.func,
  onPageSizeChange: PropTypes.func,
  showSizeChanger: PropTypes.bool,
  pageSizeOptions: PropTypes.array,
  loading: PropTypes.any,
  className: PropTypes.string,
};

export default CustomPagination;