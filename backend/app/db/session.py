import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker


load_dotenv()

database_url_env = os.getenv("DATABASE_URL")
if database_url_env:
    # Render and several other hosts provide postgres:// or postgresql:// URLs.
    if database_url_env.startswith("postgres://"):
        database_url_env = database_url_env.replace("postgres://", "postgresql+psycopg2://", 1)
    elif database_url_env.startswith("postgresql://"):
        database_url_env = database_url_env.replace("postgresql://", "postgresql+psycopg2://", 1)
    database_url = database_url_env
else:
    database_url = URL.create(
        "postgresql+psycopg2",
        username=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME"),
    )

engine = create_engine(database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
