## Flash It Climbing

### Uruchomienie w Dockerze

1. Skopiuj `.env.example` do `.env` (docker-compose.yml podstawia stamtąd zmienne, np. `MONGO_USER`/`MONGO_PASSWORD`/`MONGO_PORT` — bez tego pliku stack nie wstanie poprawnie):

```bash
cp .env.example .env
```

1. Zbuduj i odpal cały stack:

```bash
docker compose up --build
```

1. Usługi:

- **Frontend**: `http://localhost:3000`
- **Backend (FastAPI)**: `http://localhost:8000`
- **Health check**: `GET http://localhost:8000/health`

MongoDB działa w kontenerze `mongodb` z nazwą bazy `flashit` (dane w wolumenie `mongodb_data`).

### Uruchamianie testów (Backend)

Aby ręcznie odpalić testy backendu (FastAPI) z poziomu swojego komputera, przejdź do folderu `backend` i użyj przygotowanego polecenia, które automatycznie załaduje zmienne z pliku `.env` oraz zadba o ścieżki Pythona (`PYTHONPATH`):

```bash
cd backend

# Odpalenie testów "jedną komendą"
export $(grep -v '^#' ../.env | xargs) && PYTHONPATH=. .venv/bin/pytest tests
```

**Zwykły proces manualny krok-po-kroku (np. do debugowania):**

```bash
cd backend

# 1. Aktywuj środowisko
source .venv/bin/activate

# 2. Załaduj zmienne z .env
set -a && source ../.env && set +a

# 3. Uruchom testy
PYTHONPATH=. pytest tests
```