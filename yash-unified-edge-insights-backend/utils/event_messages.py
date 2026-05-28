# utils/event_messages.py

"""
Optimized event messages for the EdgeInsights Backend.
Contains only essential event messages used in production.
"""


class EventMessages:
    """
    Optimized collection of event messages for Kafka event logger.
    Only includes messages that are actively used in the system.
    """

    # System events
    SYSTEM_STARTING = "Agent Backend is starting up..."
    SYSTEM_READY = "Agent Backend is ready to process requests"
    SYSTEM_SHUTTING_DOWN = "Agent Backend is shutting down..."

    # Agent events
    AGENT_INITIALIZING = "Agent is initializing..."
    AGENT_THINKING = "Agent is analyzing your question..."
    AGENT_PROCESSING = "Agent is processing your request..."
    AGENT_READY = "Agent is ready for database queries"

    # Task events
    TASK_RECEIVED = "Agent received your question..."
    TASK_STARTING = "Agent is starting to work on your query..."
    TASK_IN_PROGRESS = "Agent is working on your question..."
    TASK_COMPLETED = "Agent is all done! Here are your results"
    TASK_FAILED = "Agent couldn't complete your request"

    # EdgeInsights specific events
    QUERY_ANALYSIS_STARTING = "Agent is understanding your question..."
    SQL_GENERATION_STARTING = "Agent is preparing to search the database..."
    SQL_EXECUTION_STARTING = "Agent is searching the database..."
    RESPONSE_GENERATION_STARTING = "Agent is preparing your answer..."
    DATABASE_CONNECTION_ESTABLISHED = "Agent has connected to the database"
    SCHEMA_ANALYSIS_STARTING = "Agent is checking available data..."

    # Aliases for backward compatibility (used in lambda_function.py)
    QUERY_ANALYSIS_START = QUERY_ANALYSIS_STARTING
    SQL_GENERATION_START = SQL_GENERATION_STARTING
    SQL_EXECUTION = SQL_EXECUTION_STARTING

    # Success events
    SUCCESS_SQL_GENERATED = "Agent is ready to search the database"
    SUCCESS_QUERY_EXECUTED = "Agent found your results"
    SUCCESS_RESPONSE_GENERATED = "Agent has prepared your answer"
    SUCCESS_TASK_COMPLETED = "Agent has completed your request successfully"
    SUCCESS_VALIDATION_PASSED = "Agent has verified the query looks good"

    # Error events
    ERROR_INVALID_REQUEST = "Agent couldn't understand your request"
    ERROR_QUERY_FAILED = "Agent couldn't get the data"
    ERROR_SQL_GENERATION_FAILED = "Agent couldn't create the search"
    ERROR_TASK_FAILED = "Agent encountered an issue"
    ERROR_SYSTEM_ERROR = "Agent ran into an error"
    ERROR_DATABASE_CONNECTION_FAILED = "Agent couldn't connect to the database"
    ERROR_TIMEOUT = "Agent is taking too long, please try again"
    ERROR_INVALID_SQL = "Agent's search query didn't work"

    # Alias for backward compatibility (used in lambda_function.py)
    ERROR_INVALID_INPUT = ERROR_INVALID_REQUEST

    # Progress events with dynamic content
    PROGRESS_AGENTS_INITIALIZING = "Initializing EdgeInsights agent..."
    PROGRESS_AGENTS_STARTED = "EdgeInsights agent started successfully"
    PROGRESS_QUERY_PROCESSING = "Processing your natural language query..."
    PROGRESS_FINALIZING = "Finalizing query results..."


class EventTypes:
    """Event type constants for categorization."""

    SYSTEM = "system"
    AGENT = "agent"
    TASK = "task"
    SUCCESS = "success"
    ERROR = "error"
    PROGRESS = "progress"


class EventPriority:
    """Event priority levels."""

    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    CRITICAL = "critical"

