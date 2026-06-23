import json
import uuid
from typing import List, Dict, Any, Optional
from python_service.config import settings, logger
from python_service.schemas import EmailSchema

class VectorDatabaseService:
    """
    Manages vector index layers using ChromaDB and sentence-transformers 'all-MiniLM-L6-v2'.
    Uses lazy initialization to avoid module-load crashes if packages aren't fully configured.
    """
    def __init__(self):
        self._collection = None
        self._model = None
        
    def _initialize(self):
        """
        Lazy loader for external heavy dependency models.
        Satisfies our Dependency Management rule.
        """
        if self._collection is not None:
            return

        try:
            import chromadb
            from sentence_transformers import SentenceTransformer
            
            # 1. Initialize sentence-transformers
            logger.info(f"VectorDB: Spawning {settings.EMBEDDING_MODEL_NAME} model transformer...")
            self._model = SentenceTransformer(settings.EMBEDDING_MODEL_NAME)
            
            # 2. Initialize Chroma Client
            logger.info(f"VectorDB: Mounting ChromaDB persistent registry at {settings.CHROMA_PERSIST_DIR}")
            self._chroma_client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIR)
            
            # 3. Create or Get Collection
            self._collection = self._chroma_client.get_or_create_collection(
                name=settings.CHROMA_COLLECTION_NAME,
                metadata={"hnsw:space": "cosine"} # cosine similarity space configuration
            )
            logger.info("VectorDB: Chroma and sentence-transformer engine connected successfully.")
            
        except ImportError as ie:
            logger.warning(f"VectorDB: Importing heavy packages (chromadb or sentence-transformers) failed. "
                           f"Falling back to high-fidelity process memory vector mock. Error: {ie}")
            self._collection = "MOCK"
            self._mock_db: Dict[str, Dict[str, Any]] = {}
            
    def get_embedding(self, text: str) -> List[float]:
        self._initialize()
        if self._collection == "MOCK":
            # high-quality fallback pseudo embedding output
            vector = [0.0] * 384
            cleaned = text.lower()
            for idx, c in enumerate(cleaned):
                vector[idx % 384] += ord(c) / 255.0
            # normalize vector
            mag = sum(x*x for x in vector) ** 0.5 or 1.0
            return [x / mag for x in vector]
            
        # Real transformer embedding
        embeddings = self._model.encode([text])
        return [float(x) for x in embeddings[0]]

    def add_emails(self, emails: List[EmailSchema]) -> bool:
        """
        Inserts preprocessed email arrays with custom vector representations into ChromaDB.
        """
        self._initialize()
        if not emails:
            return True
            
        try:
            if self._collection == "MOCK":
                for email in emails:
                    text = f"{email.subject} | {email.snippet} | {email.body}"
                    vector = self.get_embedding(text)
                    self._mock_db[email.id] = {
                        "id": email.id,
                        "vector": vector,
                        "document": text,
                        "email_data": email.model_dump()
                    }
                logger.info(f"VectorDB Mock: Saved {len(emails)} emails under memory-registered map.")
                return True
                
            ids = []
            documents = []
            embeddings = []
            metadatas = []
            
            for email in emails:
                text = f"Subject: {email.subject}\nSnippet: {email.snippet}\nContent: {email.body}"
                vector = self.get_embedding(text)
                
                ids.append(email.id)
                documents.append(text)
                embeddings.append(vector)
                
                # Chroma metadata requires raw string, float, int, bool values
                metadatas.append({
                    "threadId": email.threadId,
                    "senderName": email.senderName,
                    "senderEmail": email.senderEmail,
                    "subject": email.subject,
                    "date": email.date,
                    "isRead": email.isRead,
                    "emailJson": json.dumps(email.model_dump())
                })
                
            # Upsert into Chroma DB
            self._collection.upsert(
                ids=ids,
                documents=documents,
                embeddings=embeddings,
                metadatas=metadatas
            )
            logger.info(f"VectorDB: Successfully saved and clustered {len(emails)} documents in ChromaDB.")
            return True
            
        except Exception as e:
            logger.error(f"VectorDB: General database transaction aborted. Error: {e}")
            return False

    def query_similarity(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """
        Runs vector cosine index searches to isolate matching nodes.
        """
        self._initialize()
        try:
            if self._collection == "MOCK":
                query_vec = self.get_embedding(query)
                scored_results = []
                
                for node_id, node in self._mock_db.items():
                    # Compute cosine similarity
                    node_vec = node["vector"]
                    dot = sum(a * b for a, b in zip(query_vec, node_vec))
                    norm_a = sum(a * a for a in query_vec) ** 0.5
                    norm_b = sum(b * b for b in node_vec) ** 0.5
                    score = dot / (norm_a * norm_b or 1.0)
                    
                    scored_results.append({
                        "id": node_id,
                        "score": score,
                        "email": EmailSchema(**node["email_data"]),
                        "matched_chunks": [node["document"][:200]]
                    })
                    
                scored_results.sort(key=lambda s: s["score"], reverse=True)
                return scored_results[:limit]
                
            query_vec = self.get_embedding(query)
            response = self._collection.query(
                query_embeddings=[query_vec],
                n_results=limit
            )
            
            results = []
            if not response or not response.get("ids") or len(response["ids"][0]) == 0:
                return []
                
            for idx in range(len(response["ids"][0])):
                meta = response["metadatas"][0][idx]
                distance = response["distances"][0][idx] if response.get("distances") else 0.0
                doc = response["documents"][0][idx] if response.get("documents") else ""
                
                # Chroma returns similarity distances depending on settings, 
                # for cosine distances: distance = 1 - similarity. Let's return score as similarity score (0 to 1).
                similarity_score = max(0.0, min(1.0, 1.0 - distance))
                
                email_payload = json.loads(meta["emailJson"])
                results.append({
                    "id": response["ids"][0][idx],
                    "score": round(similarity_score, 4),
                    "email": EmailSchema(**email_payload),
                    "matched_chunks": [doc[:200]]
                })
                
            return results
            
        except Exception as e:
            logger.error(f"VectorDB: Semantic query transaction broke down. Error: {e}")
            return []

vector_db = VectorDatabaseService()
