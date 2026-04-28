pipeline {

    // ── Agent ─────────────────────────────────────────────────────────────────
    // Run every stage on any available Jenkins agent.
    // For production, replace 'any' with a label, e.g. agent { label 'docker' }
    agent any

    // ── Environment variables ─────────────────────────────────────────────────
    environment {
        APP_NAME      = 'realtime-chat-app'
        IMAGE_NAME    = "chat-app"
        IMAGE_TAG     = "${env.BUILD_NUMBER}"       // Tag with the Jenkins build number
        CONTAINER_NAME= "chat-app-container"
        HOST_PORT     = '3000'
        CONTAINER_PORT= '3000'
    }

    // ── Options ───────────────────────────────────────────────────────────────
    options {
        timestamps()                         // Add timestamps to console output
        timeout(time: 20, unit: 'MINUTES')   // Abort runaway builds
        disableConcurrentBuilds()            // Prevent parallel builds on same branch
        buildDiscarder(logRotator(numToKeepStr: '10')) // Keep only last 10 builds
    }

    // ── Triggers ──────────────────────────────────────────────────────────────
    triggers {
        // GitHub webhook triggers this. Keep pollSCM as a fallback.
        pollSCM('H/5 * * * *')
    }

    // ═════════════════════════════════════════════════════════════════════════
    stages {

        // ── Stage 1: Clone Repository ─────────────────────────────────────────
        stage('Clone Repository') {
            steps {
                echo "==> Cloning source code from GitHub…"
                // Jenkins automatically checks out the repo linked to the job.
                // If using a Multibranch Pipeline, 'checkout scm' uses the
                // branch that triggered the build.
                checkout scm
                echo "==> Source code checked out successfully."
                sh 'echo "Commit: $(git rev-parse --short HEAD)"'
            }
        }

        // ── Stage 2: Install Dependencies ────────────────────────────────────
        stage('Install Dependencies') {
            steps {
                echo "==> Installing Node.js dependencies…"
                // 'npm ci' is preferred over 'npm install' in CI:
                //  - Installs exact versions from package-lock.json
                //  - Fails if lock file is out of sync
                //  - Faster and reproducible
                sh 'npm ci'
                echo "==> Dependencies installed."
            }
        }

        // ── Stage 3: Run Tests ────────────────────────────────────────────────
        stage('Run Tests') {
            steps {
                echo "==> Running test suite…"
                sh 'npm test'
                echo "==> All tests passed."
            }
            // If tests fail, mark the build as UNSTABLE (not FAILURE)
            // so the pipeline still reports useful info.
            post {
                failure {
                    echo "Tests FAILED. Halting pipeline."
                }
            }
        }

        // ── Stage 4: Build Docker Image ───────────────────────────────────────
        stage('Build Docker Image') {
            steps {
                echo "==> Building Docker image: ${IMAGE_NAME}:${IMAGE_TAG}…"
                sh """
                    docker build \
                        --tag ${IMAGE_NAME}:${IMAGE_TAG} \
                        --tag ${IMAGE_NAME}:latest \
                        --label "build.number=${env.BUILD_NUMBER}" \
                        --label "git.commit=\$(git rev-parse --short HEAD)" \
                        .
                """
                echo "==> Docker image built successfully."
                sh "docker images ${IMAGE_NAME}"
            }
        }

        // ── Stage 5: Run Docker Container ─────────────────────────────────────
        stage('Run Docker Container') {
            steps {
                echo "==> Deploying container…"
                // Stop and remove any existing container with the same name
                sh """
                    if [ \$(docker ps -aq -f name=${CONTAINER_NAME}) ]; then
                        echo "Stopping existing container…"
                        docker stop  ${CONTAINER_NAME} || true
                        docker rm -f ${CONTAINER_NAME} || true
                    fi
                """
                // Start a new detached container
                sh """
                    docker run -d \
                        --name ${CONTAINER_NAME} \
                        --restart unless-stopped \
                        -p ${HOST_PORT}:${CONTAINER_PORT} \
                        -e NODE_ENV=production \
                        ${IMAGE_NAME}:${IMAGE_TAG}
                """
                // Verify the container is running
                sh "docker ps --filter name=${CONTAINER_NAME} --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'"
                echo "==> App is running at http://localhost:${HOST_PORT}"
            }
        }

        // ── Stage 6: Health Check ─────────────────────────────────────────────
        stage('Health Check') {
            steps {
                echo "==> Running health check…"
                // Wait up to 30 s for the app to be ready
                sh """
                    sleep 5
                    for i in \$(seq 1 6); do
                        STATUS=\$(curl -s -o /dev/null -w "%{http_code}" http://localhost:${HOST_PORT}/health || echo "000")
                        if [ "\$STATUS" = "200" ]; then
                            echo "Health check PASSED (HTTP \$STATUS)"
                            exit 0
                        fi
                        echo "Attempt \$i: HTTP \$STATUS — retrying in 5s…"
                        sleep 5
                    done
                    echo "Health check FAILED after 6 attempts"
                    exit 1
                """
            }
        }

    } // end stages

    // ═════════════════════════════════════════════════════════════════════════
    post {
        success {
            echo """
╔══════════════════════════════════════╗
║   BUILD #${env.BUILD_NUMBER} SUCCEEDED         ║
║   App running on port ${HOST_PORT}          ║
╚══════════════════════════════════════╝
            """
        }
        failure {
            echo "BUILD #${env.BUILD_NUMBER} FAILED — check console output above."
            // Optional: add email or Slack notification here
            // mail to: 'team@example.com', subject: "FAILED: ${currentBuild.fullDisplayName}"
        }
        always {
            // Clean up unused Docker images to reclaim disk space
            sh "docker image prune -f --filter 'label=build.number' || true"
        }
    }

}
