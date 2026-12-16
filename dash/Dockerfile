ARG BUILD_FROM
FROM $BUILD_FROM
COPY requirements.txt /tmp/requirements.txt
RUN python3 -m venv /opt/venv \
 && /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt
COPY app /app
ENV PATH="/opt/venv/bin:$PATH"
# Replaces the obsolete watchdog option: the screen server answers /health on port 8092.
HEALTHCHECK --interval=60s --timeout=10s --start-period=30s --retries=3 \
  CMD python3 -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8092/health', timeout=5).status == 200 else 1)"
CMD ["python3", "/app/main.py"]
