# Hugging Face Spaces / Docker Universal Image for FSU Luogu-Style OJ
FROM node:22-bookworm-slim

# Install compilers & runtimes: C, C++, Python 3, Java (OpenJDK 17), plus tini for clean process reaping
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    g++ \
    python3 \
    openjdk-17-jdk-headless \
    tini \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user with uid 1000 (required by Hugging Face Spaces)
RUN useradd -m -u 1000 user

WORKDIR /app

# Copy project source
COPY package.json ./
COPY judge/ ./judge/
COPY server/ ./server/
COPY public/ ./public/
COPY scripts/ ./scripts/

# Compile POSIX C judge runner and build the full B2001-B2100 problem bank (1000 test cases)
RUN gcc -O2 -Wall -Wextra judge/runner.c -o judge/runner \
    && node scripts/generate_bank.js \
    && mkdir -p /app/data/store /app/data/problems \
    && chown -R user:user /app

USER user

ENV HOST=0.0.0.0
ENV PORT=7860
ENV PUBLIC_MODE=1

EXPOSE 7860

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server/index.js"]
