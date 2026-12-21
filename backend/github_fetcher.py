import os
import re
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx

MAX_GITHUB_ZIP_BYTES = 6 * 1024 * 1024  # 6 MB cap (Render free-tier RAM safe)
ALLOWED_HOSTS = {"github.com", "www.github.com"}
ALLOWED_REDIRECT_HOSTS = {
    "github.com",
    "www.github.com",
    "api.github.com",
    "codeload.github.com",
    "objects.githubusercontent.com",
}

SEGMENT_RE = re.compile(r"^[A-Za-z0-9._-]{1,100}$")
BRANCH_RE = re.compile(r"^[A-Za-z0-9._/-]{1,120}$")


@dataclass(frozen=True)
class ParsedGitHubRepo:
    owner: str
    repo: str
    branch: str | None = None

    @property
    def full_name(self) -> str:
        return f"{self.owner}/{self.repo}"


def parse_github_url(raw_url: str) -> ParsedGitHubRepo:
    """Parse github.com/owner/repo, .../tree/branch, or owner/repo safely."""
    text = raw_url.strip()
    if not text:
        raise ValueError("GitHub repository URL khaali nahi ho sakta.")

    # Allow shorthand like "owner/repo"
    if "://" not in text and not text.startswith(("github.com/", "www.github.com/")):
        if text.count("/") == 1 and " " not in text:
            text = f"https://github.com/{text}"
        else:
            raise ValueError("Sahi public GitHub URL daalein (e.g. https://github.com/owner/repo).")
    elif not text.startswith(("http://", "https://")):
        text = f"https://{text}"

    parsed = urlparse(text)
    host = (parsed.hostname or "").lower()
    if parsed.scheme not in {"http", "https"} or host not in ALLOWED_HOSTS:
        raise ValueError("Sirf github.com ke public repository URLs allowed hain.")

    parts = [segment for segment in parsed.path.split("/") if segment]
    if len(parts) < 2:
        raise ValueError("URL mein owner aur repo name dono hone chahiye (github.com/owner/repo).")

    owner = parts[0]
    repo = parts[1]
    if repo.endswith(".git"):
        repo = repo[:-4]

    if not SEGMENT_RE.match(owner) or not SEGMENT_RE.match(repo) or repo in {".", ".."}:
        raise ValueError("GitHub owner ya repo name invalid hai.")

    branch: str | None = None
    if len(parts) >= 4 and parts[2] == "tree":
        candidate_branch = "/".join(parts[3:])
        if ".." in candidate_branch or not BRANCH_RE.match(candidate_branch):
            raise ValueError("GitHub branch name invalid hai.")
        branch = candidate_branch

    return ParsedGitHubRepo(owner=owner, repo=repo, branch=branch)


def _stream_zip_from_url(
    client: httpx.Client,
    url: str,
    headers: dict[str, str],
    max_bytes: int,
) -> tuple[int, bytes]:
    """Follow up to 3 verified GitHub redirects and stream bytes with a strict size cap."""
    current_url = url
    for _ in range(4):
        with client.stream("GET", current_url, headers=headers, follow_redirects=False) as resp:
            if resp.status_code in {301, 302, 303, 307, 308}:
                location = resp.headers.get("location", "").strip()
                if not location:
                    return 502, b""
                next_host = (urlparse(location).hostname or "").lower()
                if next_host not in ALLOWED_REDIRECT_HOSTS:
                    raise ValueError("Unexpected redirect host detected; download blocked.")
                current_url = location
                continue

            if resp.status_code != 200:
                return resp.status_code, b""

            content_length = resp.headers.get("content-length")
            if content_length and content_length.isdigit() and int(content_length) > max_bytes:
                raise ValueError(
                    f"Repository archive {max_bytes // (1024 * 1024)} MB se bada hai. Chhota repo ya specific folder try karein."
                )

            chunks = bytearray()
            for chunk in resp.iter_bytes(chunk_size=65_536):
                chunks.extend(chunk)
                if len(chunks) > max_bytes:
                    raise ValueError(
                        f"Repository archive {max_bytes // (1024 * 1024)} MB limit cross kar gaya. Chhota repo try karein."
                    )

            data = bytes(chunks)
            if not data.startswith((b"PK\x03\x04", b"PK\x05\x06")):
                raise ValueError("GitHub se valid .zip archive nahi mila — check karein ki repo public hai.")
            return 200, data

    raise ValueError("GitHub download mein zyada redirects aaye. Dobara try karein.")


def download_github_repo_zip(
    repo_url: str,
    branch_override: str | None = None,
    max_bytes: int = MAX_GITHUB_ZIP_BYTES,
) -> tuple[ParsedGitHubRepo, str, bytes]:
    """Download a public GitHub repository as a .zip archive in memory."""
    parsed = parse_github_url(repo_url)
    target_branch = (branch_override or "").strip() or parsed.branch
    if target_branch and (".." in target_branch or not BRANCH_RE.match(target_branch)):
        raise ValueError("Branch name invalid hai.")

    github_token = os.getenv("GITHUB_TOKEN", "").strip()
    base_headers = {"User-Agent": "CodeReview-AI/1.0"}
    api_headers = {
        "User-Agent": "CodeReview-AI/1.0",
        "Accept": "application/vnd.github+json",
    }
    if github_token:
        api_headers["Authorization"] = f"Bearer {github_token}"

    # Direct archive URLs avoid GitHub's 60 req/hr unauthenticated REST API rate limit on Render
    candidates: list[tuple[str, str, dict[str, str]]] = []
    if target_branch:
        candidates.append(
            (
                target_branch,
                f"https://github.com/{parsed.owner}/{parsed.repo}/archive/refs/heads/{target_branch}.zip",
                base_headers,
            )
        )
        candidates.append(
            (
                target_branch,
                f"https://api.github.com/repos/{parsed.owner}/{parsed.repo}/zipball/{target_branch}",
                api_headers,
            )
        )
    else:
        candidates.append(
            (
                "main",
                f"https://github.com/{parsed.owner}/{parsed.repo}/archive/refs/heads/main.zip",
                base_headers,
            )
        )
        candidates.append(
            (
                "master",
                f"https://github.com/{parsed.owner}/{parsed.repo}/archive/refs/heads/master.zip",
                base_headers,
            )
        )
        candidates.append(
            (
                "default",
                f"https://api.github.com/repos/{parsed.owner}/{parsed.repo}/zipball",
                api_headers,
            )
        )

    last_status = 404
    try:
        with httpx.Client(timeout=httpx.Timeout(30.0, connect=10.0)) as client:
            for branch_label, url, headers in candidates:
                status, data = _stream_zip_from_url(client, url, headers, max_bytes)
                if status == 200 and data:
                    return parsed, branch_label, data
                last_status = status
                if status in {403, 429}:
                    break
    except httpx.TimeoutException as exc:
        raise ValueError("GitHub se repository download timeout ho gaya. Thodi der baad try karein.") from exc
    except httpx.HTTPError as exc:
        raise ValueError(f"GitHub connection error: {type(exc).__name__}") from exc

    if last_status in {403, 429}:
        raise ValueError("GitHub rate limit hit hua. Thodi der baad try karein ya branch name specify karein.")
    if target_branch:
        raise ValueError(
            f"Repository '{parsed.full_name}' ya branch '{target_branch}' nahi mili (confirm karein ki repo public hai)."
        )
    raise ValueError(
        f"Repository '{parsed.full_name}' nahi mili ya private hai. Sirf public GitHub repos scan ho sakte hain."
    )