# Use a Python base image
FROM python:3.12-slim

# Set the working directory in the container
WORKDIR /app

# Copy the requirements file into the container
COPY requirements.txt .

# Install the Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# RUN pip freeze > requirements-frozen.txt

# Copy the application code into the container
COPY . .

# Expose the port your application will run on (e.g., 8000)
EXPOSE 8000

# Set the command to run the application using Uvicorn
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]


