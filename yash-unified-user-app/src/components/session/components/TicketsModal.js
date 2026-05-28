import { useState, useMemo } from "react";
import PropTypes from "prop-types";
import { Input, Modal, Typography, Pagination, Tag, Card, Row, Col } from "antd";
import { Sparkles, TicketIcon } from "lucide-react";

const { Paragraph, Text } = Typography;

export default function TicketsModal({
  isTicketModalVisible,
  setIsTicketModalVisible,
  profileData,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 4;

  // Filter tickets across all fields
  const filteredTickets = useMemo(() => {
    if (!profileData?.tickets_raised) return [];
    return profileData.tickets_raised.filter((ticket) => {
      const haystack = Object.values({
        subject: ticket.subject?.name,
        subjectDesc: ticket.subject?.description,
        description: ticket.description,
        status: ticket.status,
        priority: ticket.priority,
        org: ticket.organization?.name,
        assigned: ticket.assigned_to,
      })
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchTerm.toLowerCase());
    });
  }, [searchTerm, profileData]);

  const paginatedTickets = useMemo(
    () => filteredTickets.slice((page - 1) * pageSize, page * pageSize),
    [filteredTickets, page, pageSize]
  );

  return (
   <Modal
  open={isTicketModalVisible}
  onCancel={() => {
    setIsTicketModalVisible(false);
    setSearchTerm(""); // reset search on close
    setPage(1);        // reset pagination too
  }}
  afterClose={() => {
    setSearchTerm(""); // also ensures cleanup when fully closed
    setPage(1);
  }}
  footer={null}
  style={{
    top: "3vh",
    paddingBottom: 0,
  }}
  styles={{
    body: {
      padding: "16px",
      maxHeight: "80vh",
      overflowY: "auto",
    }
  }}
  className="ticket-modal lg:w-[40vh]"
  destroyOnHidden={true}


      title={
        <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 ">
                        <div className="relative">
                            <TicketIcon className="w-5 h-5 text-blue-600" />
                            <Sparkles className="w-3 h-3 text-yellow-500 absolute -top-1 -right-1 animate-pulse" />
                        </div>
                        <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                            Tickets
                        </span>
                    </div>
          <Input.Search
            placeholder="Search tickets..."
            allowClear
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            style={{ width: 260 , marginRight: "8px" , marginLeft: "4px"}}
          />
        </div>
      }
    >
      <div className="p-4 space-y-4">
        {paginatedTickets.length > 0 ? (
          paginatedTickets.map((ticket) => {
            let statusColor = "default";
            if (ticket.status === "open") statusColor = "green";
            else if (ticket.status === "in-progress") statusColor = "blue";

            let priorityColor = "blue";
            if (ticket.priority === "high") priorityColor = "red";
            else if (ticket.priority === "medium") priorityColor = "orange";

            return (
            <Card
              key={ticket.ticket_id}
              className="rounded-lg shadow-sm hover:shadow-md transition"
            >
              <Row justify="space-between" align="middle">
                <Col>
                  <Text strong className="text-base">
                    {ticket.subject?.name || "Untitled Ticket"}
                  </Text>
                </Col>
                <Col>
                  <Tag color={statusColor}>
                    {ticket.status || "N/A"}
                  </Tag>
                </Col>
              </Row>

              {ticket.subject?.description && (
                <Paragraph
                  type="secondary"
                  ellipsis={{ rows: 1 }}
                  className="!mb-2 !mt-1 text-sm"
                >
                  {ticket.subject?.description}
                </Paragraph>
              )}

              <Row gutter={[16, 8]} className="text-sm text-gray-600">
                <Col span={12}>
                  <Text strong>Priority: </Text>
                  <Tag color={priorityColor}>
                    {ticket.priority || "N/A"}
                  </Tag>
                </Col>
                <Col span={12}>
                  <Text strong>Created: </Text>
                  {ticket.created_at
                    ? new Date(ticket.created_at).toLocaleString()
                    : "N/A"}
                </Col>
                <Col span={12}>
                  <Text strong>Organization: </Text>
                  {ticket.organization?.name || "N/A"}
                </Col>
                <Col span={12}>
                  <Text strong>Assigned To: </Text>
                  {ticket.assigned_to || "Unassigned"}
                </Col>
                <Col span={24}>
                  <Text strong>Description: </Text>
                  <Paragraph
                    ellipsis={{ rows: 2, expandable: true, symbol: "more" }}
                    className="!mb-0"
                  >
                    {ticket.description || "N/A"}
                  </Paragraph>
                </Col>
              </Row>
            </Card>
          );})
        ) : (
          <div className="py-8 text-center text-gray-500">
            No tickets found.
          </div>
        )}

        {/* Pagination */}
        {filteredTickets.length > pageSize && (
          <Pagination
            current={page}
            pageSize={pageSize}
            total={filteredTickets.length}
            onChange={setPage}
            className="text-center mt-4"
          />
        )}
      </div>
        <style>{`
                .ticket-modal .ant-modal-content {
                    border-radius: 16px !important;
                    overflow: hidden;
                    box-shadow: 0 20px 60px -10px rgba(0, 0, 0, 0.15) !important;
                }
                
                .ticket-modal .ant-modal-header {
                    border-bottom: 1px solid #e5e7eb !important;
                    padding: 20px 24px !important;
                    background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%) !important;
                }
                
                .ticket-modal .ant-modal-body {
                    padding: 0px !important;
                }
                
                .ticket-modal .ant-modal-footer {
                    border-top: 1px solid #e5e7eb !important;
                    padding: 16px 24px !important;
                    background: #f8fafc !important;
                }
                
               
            `}</style>
    </Modal>


  );
}

TicketsModal.propTypes = {
  isTicketModalVisible: PropTypes.bool,
  setIsTicketModalVisible: PropTypes.func,
  profileData: PropTypes.shape({
    tickets_raised: PropTypes.array,
  }),
};
