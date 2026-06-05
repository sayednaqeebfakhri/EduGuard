import re

FULL_NAME_PATTERN = re.compile(r"^[A-Za-z]+(?: [A-Za-z]+)*\.?$")
PASSWORD_MIN_LENGTH = 8


def validate_full_name(value: str) -> str | None:
    name = value.strip()
    if not name:
        return "Full name is required."
    if not FULL_NAME_PATTERN.fullmatch(name):
        return (
            "Full name must contain only letters and spaces "
            "(e.g. Hadeed Ul Hassan). Numbers and special characters are not allowed."
        )
    if len(name.replace(".", "").replace(" ", "")) < 2:
        return "Full name is too short."
    return None


def validate_password(value: str) -> str | None:
    if len(value) < PASSWORD_MIN_LENGTH:
        return f"Password must be at least {PASSWORD_MIN_LENGTH} characters long."
    if not re.search(r"[A-Z]", value):
        return "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", value):
        return "Password must include at least one lowercase letter."
    if not re.search(r"\d", value):
        return "Password must include at least one number."
    if not re.search(r"[^A-Za-z0-9]", value):
        return "Password must include at least one special character."
    return None


def validate_email(value: str) -> str | None:
    email = value.strip()
    if not email:
        return "Email is required."
    # Practical check; Pydantic EmailStr enforces on the server as well.
    if not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
        return "Please enter a valid email address."
    return None
