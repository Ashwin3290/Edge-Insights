import React, { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Select, Avatar } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import { useSelector } from 'react-redux';

const { Option } = Select;

const getUserFullName = (user) => {
  if (!user) return 'Unknown User';
  return `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Unknown User';
};

const UserOption = ({ user }) => {
  const fullName = getUserFullName(user);
  return (
    <Option
      key={user.id}
      value={user.id}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Avatar
          size="small"
          icon={<UserOutlined />}
          style={{ backgroundColor: '#1890ff', flexShrink: 0 }}
        />
        <div style={{ overflow: 'hidden' }}>
          <div style={{
            fontSize: '14px',
            fontWeight: 500,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            fontFamily: 'Arial'
          }}>
            {fullName} - {user.email}
          </div>
        </div>
      </div>
    </Option>
  );
};

UserOption.propTypes = {
  user: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    email: PropTypes.string,
    first_name: PropTypes.string,
    last_name: PropTypes.string
  }).isRequired
};

const UserSelectDropdownRender = ({ menu, displayUsers, searchValue }) => (
  <div>
    {menu}
    {displayUsers.length >= 50 && !searchValue && (
      <div
        style={{
          padding: '8px 12px',
          borderTop: '1px solid #f0f0f0',
          fontSize: '12px',
          color: '#999',
          textAlign: 'center'
        }}
      >
        Showing first 50 users. Type to search for more...
      </div>
    )}
  </div>
);

UserSelectDropdownRender.propTypes = {
  menu: PropTypes.node.isRequired,
  displayUsers: PropTypes.array.isRequired,
  searchValue: PropTypes.string.isRequired
};

const NotFoundContent = ({ usersLoading, searchValue, displayUsers }) => {
  if (usersLoading) return 'Loading...';
  if (searchValue && (!displayUsers || displayUsers.length === 0)) return 'No users found';
  if (!searchValue) return 'Type to search users...';
  return null;
};

NotFoundContent.propTypes = {
  usersLoading: PropTypes.bool.isRequired,
  searchValue: PropTypes.string.isRequired,
  displayUsers: PropTypes.array.isRequired
};

const OptimizedUserSelect = () => {
  const [searchValue, setSearchValue] = useState('');

  const { users = [] } = useSelector(state => state.workspace || {});
  const workspaceLiveModeConversation = useSelector(state => state.workspace?.workspaceLiveModeConversation);
  const usersLoading = workspaceLiveModeConversation?.loading ?? false;
  const usersError = workspaceLiveModeConversation?.error;

  // Filter and limit users for better performance
  const displayUsers = useMemo(() => {
    if (!users || users.length === 0) return [];

    let filtered = users;

    // Apply search filter if there's a search term
    if (searchValue) {
      filtered = users.filter(user => {
        const fullName = getUserFullName(user);
        return (
          fullName.toLowerCase().includes(searchValue.toLowerCase()) ||
          (user?.email || '').toLowerCase().includes(searchValue.toLowerCase())
        );
      });
    }

    // Limit results to prevent UI freeze
    const limit = searchValue ? 100 : 50;
    return filtered.slice(0, limit);
  }, [users, searchValue]);

  const handleSearch = (value) => {
    setSearchValue(value);
  };

  const handleDropdownVisibleChange = (open) => {
    if (!open) {
      setSearchValue(''); // Clear search when closing
    }
  };

  const renderDropdown = useCallback((menu) => (
    <UserSelectDropdownRender
      menu={menu}
      displayUsers={displayUsers}
      searchValue={searchValue}
    />
  ), [displayUsers, searchValue]);

  let selectOptions;
  if (usersError) {
    selectOptions = <Option disabled value="">Failed to load users</Option>;
  } else if (displayUsers && displayUsers.length > 0) {
    selectOptions = displayUsers.map((user) => <UserOption key={user.id} user={user} />);
  } else {
    selectOptions = <Option disabled value="">No users available</Option>;
  }

  return (
    <Select
      placeholder={usersError ? "Error loading users" : "Search and select team owner..."}
      showSearch
      onSearch={handleSearch}
      onOpenChange={handleDropdownVisibleChange}
      loading={usersLoading}
      filterOption={false} // We handle filtering manually
      size="large"
      disabled={usersLoading || usersError}
      labelInValue // Use labelInValue to ensure proper display
      optionLabelProp="children" // Use children for display
      notFoundContent={<NotFoundContent usersLoading={usersLoading} searchValue={searchValue} displayUsers={displayUsers} />}
      popupRender={renderDropdown}
    >
      {selectOptions}
    </Select>
  );
};
 
export default OptimizedUserSelect;
 