import re
from dataclasses import dataclass

PLACEHOLDER_WORDS = (
    "example",
    "your_",
    "your-",
    "changeme",
    "placeholder",
    "dummy",
    "test_key",
    "replace_me",
    "xxxx",
    "****",
)

SECRET_RULES: list[tuple[str, re.Pattern[str], str]] = [
    (
        "Hardcoded Google / Gemini API Key",
        re.compile(r"\bAIza[0-9A-Za-z\-_]{35}\b"),
        "API key ko code se hata kar environment variable (.env) mein rakhein aur leaked key ko rotate karein.",
    ),
    (
        "Hardcoded GitHub Token",
        re.compile(r"\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,})\b"),
        "GitHub token ko code mein mat rakhein; turant revoke karke GitHub Secrets ya .env use karein.",
    ),
    (
        "Hardcoded Secret API Key (sk-)",
        re.compile(r"\bsk-[A-Za-z0-9\-_]{20,}\b"),
        "Secret key ko .env file mein shift karein aur public repo mein expose hui ho to turant rotate karein.",
    ),
    (
        "Hardcoded AWS Access Key",
        re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
        "AWS credentials ko IAM roles ya environment variables ke zariye load karein.",
    ),
    (
        "Exposed Private Key Block",
        re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----"),
        "Private key kabhi source code mein commit na karein; secure key vault ya file path env var use karein.",
    ),
    (
        "Database URL With Hardcoded Password",
        re.compile(r"(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis)://[^:\s'\"]+:[^@\s'\"]+@"),
        "Database connection string ko DATABASE_URL environment variable se read karein.",
    ),
    (
        "Hardcoded Secret / Password Assignment",
        re.compile(
            r"(?i)\b(?:api_?key|secret_?key|admin_?secret|jwt_?secret|access_?token|auth_?token|password|passwd)\b"
            r"\s*[:=]\s*['\"]([^'\"\s]{6,})['\"]"
        ),
        "Sensitive secret ya password ko hardcode karne ke bajay os.getenv() / process.env se load karein.",
    ),
]


@dataclass(frozen=True)
class SecretMatch:
    line: int
    title: str
    message: str
    suggestion: str


def _looks_like_placeholder(text: str) -> bool:
    lowered = text.lower()
    if any(word in lowered for word in PLACEHOLDER_WORDS):
        return True
    if lowered.startswith(("<", "${", "{", "$")):
        return True
    return False


def scan_hardcoded_secrets(code: str) -> list[SecretMatch]:
    matches: list[SecretMatch] = []
    seen: set[tuple[int, str]] = set()

    for line_no, line_text in enumerate(code.splitlines(), start=1):
        stripped = line_text.strip()
        if not stripped or stripped.startswith(("#", "//", "/*", "*")):
            continue

        for title, pattern, suggestion in SECRET_RULES:
            found = pattern.search(line_text)
            if not found:
                continue

            captured = found.group(1) if found.lastindex else found.group(0)
            if _looks_like_placeholder(captured):
                continue

            key = (line_no, title)
            if key in seen:
                continue
            seen.add(key)

            masked = f"{captured[:4]}***" if len(captured) > 6 else "***"
            matches.append(
                SecretMatch(
                    line=line_no,
                    title=title,
                    message=f"Line {line_no} par hardcoded credential pattern ({masked}) mila hai.",
                    suggestion=suggestion,
                )
            )
            break

    return matches