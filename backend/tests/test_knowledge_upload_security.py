import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from starlette.datastructures import UploadFile

from app import knowledge_routes


class KnowledgeUploadSecurityTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.upload_dir = Path(self.temp_dir.name)
        self.upload_patch = patch.object(knowledge_routes, "UPLOAD_DIR", self.upload_dir)
        self.upload_patch.start()
        self.auth_patch = patch.object(knowledge_routes, "verify_reviewer")
        self.verify_reviewer = self.auth_patch.start()
        self.ingest_patch = patch.object(knowledge_routes, "ingest_document")
        self.ingest_document = self.ingest_patch.start()
        self.ingest_document.side_effect = lambda path: {
            "document": path.name,
            "chunks_added": 1,
        }

    async def asyncTearDown(self):
        self.ingest_patch.stop()
        self.auth_patch.stop()
        self.upload_patch.stop()
        self.temp_dir.cleanup()

    async def upload(self, filename, content):
        return await knowledge_routes.upload_knowledge_document(
            UploadFile(filename=filename, file=io.BytesIO(content)),
            reviewer_token="reviewer-token",
        )

    async def test_upload_streams_to_unique_safe_filename(self):
        first = await self.upload("../policy.txt", b"approved policy text")
        second = await self.upload("../policy.txt", b"another policy text")
        self.assertEqual(first["original_filename"], "policy.txt")
        self.assertNotEqual(first["document"], second["document"])
        self.assertEqual(len(list(self.upload_dir.iterdir())), 2)
        self.assertTrue(all(path.parent == self.upload_dir for path in self.upload_dir.iterdir()))

    async def test_windows_path_separator_is_removed(self):
        result = await self.upload(".." + chr(92) + "private" + chr(92) + "policy.txt", b"policy text")
        self.assertEqual(result["original_filename"], "policy.txt")
        self.assertEqual(len(list(self.upload_dir.iterdir())), 1)

    async def test_oversized_upload_is_rejected_and_partial_file_removed(self):
        with patch.object(knowledge_routes, "MAX_FILE_SIZE", 4):
            with self.assertRaises(HTTPException) as caught:
                await self.upload("large.txt", b"12345")
        self.assertEqual(caught.exception.status_code, 413)
        self.assertEqual(list(self.upload_dir.iterdir()), [])

    async def test_unsupported_extension_is_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            await self.upload("payload.exe", b"not allowed")
        self.assertEqual(caught.exception.status_code, 400)
        self.assertEqual(list(self.upload_dir.iterdir()), [])
        self.ingest_document.assert_not_called()

    async def test_parse_failure_does_not_leave_uploaded_file(self):
        self.ingest_document.side_effect = ValueError("internal parser detail")
        with self.assertRaises(HTTPException) as caught:
            await self.upload("broken.pdf", b"not a real pdf")
        self.assertEqual(caught.exception.status_code, 422)
        self.assertNotIn("internal parser detail", caught.exception.detail)
        self.assertEqual(list(self.upload_dir.iterdir()), [])

    async def test_missing_reviewer_is_rejected_before_writing(self):
        self.verify_reviewer.side_effect = HTTPException(status_code=401)
        upload = UploadFile(filename="private.txt", file=io.BytesIO(b"private"))
        with self.assertRaises(HTTPException) as caught:
            await knowledge_routes.upload_knowledge_document(
                upload,
                reviewer_token=None,
            )
        self.assertEqual(caught.exception.status_code, 401)
        self.assertTrue(upload.file.closed)
        self.assertEqual(list(self.upload_dir.iterdir()), [])
        self.ingest_document.assert_not_called()


if __name__ == "__main__":
    unittest.main()
