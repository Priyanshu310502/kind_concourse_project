# Commands Reference — K8s Practice Project

All Docker, Kind, and kubectl commands used in this project, in the order they were run.

---

## 1. Docker Commands

### Build the backend image
```bash
cd backend
docker build -t k8s-backend:v1 .
```
Builds a Docker image from the `Dockerfile` in the `backend/` folder and tags it `k8s-backend:v1`.

### Run the image locally (quick test, without Kubernetes)
```bash
docker run -d --name be-test -p 8000:8000 k8s-backend:v1
```
Runs the container in the background, mapping container port 8000 to host port 8000.

### Check running containers
```bash
docker ps
```

### View container logs
```bash
docker logs be-test
```

### Stop and remove a test container
```bash
docker rm -f be-test
```

### Remove an image
```bash
docker rmi k8s-backend:v1
```

### Check if Docker daemon is running
```bash
docker info
```

---

## 2. Kind Commands (Kubernetes in Docker)

### Create a cluster from config file
```bash
kind create cluster --config kind-config.yaml
```
Creates a local multi-node cluster (1 control-plane + 2 workers, as defined in `kind-config.yaml`). Kind runs each "node" as a Docker container.

### List all Kind clusters
```bash
kind get clusters
```

### Load a locally built Docker image into the cluster
```bash
kind load docker-image k8s-backend:v1 --name k8s-practice
```
Necessary because Kind nodes can't see your local Docker images or pull from a registry by default — the image must be explicitly loaded onto every node.

### Verify an image is present inside a node
```bash
docker exec -it k8s-practice-worker crictl images | grep k8s-backend
```

### Pause the cluster (preserve state, free up CPU/RAM)
```bash
docker stop k8s-practice-control-plane k8s-practice-worker k8s-practice-worker2
```
Resume later with:
```bash
docker start k8s-practice-control-plane k8s-practice-worker k8s-practice-worker2
```

### Delete the cluster completely
```bash
kind delete cluster --name k8s-practice
```
Removes everything. Since the config and manifests are saved under `kind-config.yaml` and `k8s/`, the cluster can be rebuilt in ~2 minutes.

---

## 3. kubectl Commands

### Check cluster nodes
```bash
kubectl get nodes
kubectl get nodes -o wide
```

### Apply manifests (create/update objects declared in a YAML file)
```bash
kubectl apply -f k8s/backend-deployment.yaml
```

### Generate a manifest scaffold via dry-run (instead of writing YAML by hand)
```bash
kubectl create deployment backend --image=k8s-backend:v1 --replicas=2 --dry-run=client -o yaml
kubectl create service clusterip backend-svc --tcp=8000:8000 --dry-run=client -o yaml
```
Note: dry-run output still needs manual fixes (e.g. `imagePullPolicy: Never` for Kind, matching `selector` labels).

### Check running Pods
```bash
kubectl get pods
kubectl get pods -o wide     # also shows which node each pod is scheduled on
```

### Check Deployment status
```bash
kubectl get deployment
```

### Check Services
```bash
kubectl get svc
```

### Access a ClusterIP service from your laptop (tunnel to localhost)
```bash
kubectl port-forward svc/backend-svc 8000:8000
```
`ClusterIP` services are only reachable from inside the cluster; `port-forward` is the local-dev way to reach them from the host machine.

### Expose a port-forward to other network namespaces (e.g. Concourse task containers)
```bash
kubectl port-forward --address 0.0.0.0 svc/backend-svc 8000:8000
```
Default `port-forward` only binds to `127.0.0.1` on the host — unreachable from other containers. `--address 0.0.0.0` binds it to all interfaces, so it can be reached via the host's LAN IP.

---

## 4. Concourse Commands (docker-compose + fly CLI)

### Start Concourse (web + worker + Postgres) locally
```bash
cd concourse
docker-compose up -d
```
Runs Postgres (pipeline state) + Concourse (web UI/API + worker, combined via `quickstart` mode). Web UI: http://localhost:8080

### Stop / restart Concourse (needed after editing docker-compose.yml)
```bash
docker-compose down
docker-compose up -d
```

### Check container status and logs
```bash
docker-compose ps -a
docker logs concourse-concourse-1 --tail 50
```

### Install fly CLI (Concourse's command-line tool)
```bash
curl -o fly 'http://localhost:8080/api/v1/cli?arch=arm64&platform=darwin'
chmod +x fly
sudo mv fly /usr/local/bin/fly
```

### Login to a Concourse server (creates a named "target")
```bash
fly -t local login -c http://localhost:8080 -u test -p test
```

### Upload/update a pipeline from a YAML file
```bash
fly -t local set-pipeline -p <pipeline-name> -c <path-to-pipeline.yml>
```
`<pipeline-name>` is chosen by you via `-p` — it does not have to match the file name.

### Unpause a pipeline (pipelines start paused by default)
```bash
fly -t local unpause-pipeline -p <pipeline-name>
```

### Manually trigger a job and watch live logs
```bash
fly -t local trigger-job -j <pipeline-name>/<job-name> --watch
```

### Key docker-compose.yml environment variables (DNS fixes for local dev)
- `CONCOURSE_WORKER_CONTAINERD_DNS_SERVER: 8.8.8.8` — fixes task containers being unable to resolve external hosts (e.g. Docker Hub) when using the `containerd` runtime backend. **Note:** `CONCOURSE_GARDEN_*` variables must NOT be set alongside this — they conflict, since Garden and containerd are two different (mutually exclusive) worker runtime backends.
- Task containers spawned by Concourse's worker do not get Docker Desktop's special `host.docker.internal` DNS entry (that's only injected into the outer Docker/OrbStack containers, not Concourse's nested containerd containers) — use the host machine's actual LAN IP instead (`ipconfig getifaddr en0` on macOS).

---

## 5. Git / GitHub Commands

### Initialize a repo and make the first commit
```bash
git init
git add backend/
git commit -m "Initial backend CRUD app"
```

### Rename the current branch to main (Git's older default is `master`)
```bash
git branch -M main
```

### Connect to a GitHub remote and push
```bash
git remote add origin <repo-url>
git push -u origin main
```

---

## Full Workflow Summary (this project so far)

```
1. Write backend app (backend/server.js, package.json)
2. docker build -t k8s-backend:v1 ./backend
3. kind create cluster --config kind-config.yaml
4. kind load docker-image k8s-backend:v1 --name k8s-practice
5. kubectl apply -f k8s/backend-deployment.yaml
6. kubectl port-forward --address 0.0.0.0 svc/backend-svc 8000:8000
7. curl http://localhost:8000/health

8. cd concourse && docker-compose up -d
9. fly -t local login -c http://localhost:8080 -u test -p test
10. fly -t local set-pipeline -p backend-check -c pipelines/backend-check.yml
11. fly -t local unpause-pipeline -p backend-check
12. fly -t local trigger-job -j backend-check/backend-api-check --watch
```
