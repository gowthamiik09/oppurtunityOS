from typing import List
from python_service.config import logger
from python_service.schemas import SearchResult, EmailSchema
from python_service.services.vector_db import vector_db

class RAGPipelineService:
    """
    Core RAG Pipeline coordinates document extraction and ranking using ChromaDB clusters.
    """
    
    @staticmethod
    def query(user_query: str, limit: int = 5) -> List[SearchResult]:
        """
        Takes raw user query text, embeds using all-MiniLM-L6-v2, searches ChromaDB,
        and translates query matches back to typed SearchResult models.
        """
        logger.info(f"RAGPipeline: Execution initiated with target search term: '{user_query}'")
        if not user_query:
            return []
            
        try:
            # Query chroma backend
            matches = vector_db.query_similarity(user_query, limit=limit)
            
            results: List[SearchResult] = []
            for match in matches:
                # Compile back to structured response schemas
                result_item = SearchResult(
                    email=match["email"],
                    score=match["score"],
                    matched_chunks=match["matched_chunks"]
                )
                results.append(result_item)
                
            logger.info(f"RAGPipeline: Finished parsing results. Recovered {len(results)} matches.")
            return results
            
        except Exception as e:
            logger.error(f"RAGPipeline: Failed query compilation. Error: {e}")
            return []

rag_pipeline = RAGPipelineService()
