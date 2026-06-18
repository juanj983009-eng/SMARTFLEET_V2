FROM python:3.10-slim
WORKDIR /app
RUN pip install --no-cache-dir cassandra-driver
COPY simulator.py .
CMD ["python", "-u", "simulator.py"]
