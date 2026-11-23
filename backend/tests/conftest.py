"""Shared pytest fixtures. Each test gets a fresh app and an empty in-memory database."""
import pytest
from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db as _db
from app.models import ROLE_ADMIN, ROLE_MEMBER, Board, BoardColumn, BoardMember, Card, Comment, User


@pytest.fixture
def app():
    app = create_app("testing")
    with app.app_context():
        _db.create_all()
        yield app
        _db.session.remove()
        _db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def db(app):
    return _db


def make_user(name="Ihsan", email="ihsan@example.com", password="password123"):
    user = User(name=name, email=email)
    user.set_password(password)
    _db.session.add(user)
    _db.session.commit()
    return user


def headers_for(user):
    return {"Authorization": f"Bearer {create_access_token(identity=user.id)}"}


@pytest.fixture
def user(app):
    return make_user()


@pytest.fixture
def other_user(app):
    return make_user(name="Other", email="other@example.com")


@pytest.fixture
def auth_headers(user):
    return headers_for(user)


@pytest.fixture
def other_user_headers(other_user):
    return headers_for(other_user)


@pytest.fixture
def board(user):
    board = Board(name="Launch", owner_id=user.id)
    _db.session.add(board)
    _db.session.flush()
    _db.session.add(BoardMember(board_id=board.id, user_id=user.id, role=ROLE_ADMIN))
    _db.session.commit()
    return board


@pytest.fixture
def add_member(board):
    """Add a user to the shared board with the given role."""
    def _add(member, role=ROLE_MEMBER):
        _db.session.add(BoardMember(board_id=board.id, user_id=member.id, role=role))
        _db.session.commit()
    return _add


@pytest.fixture
def column(board):
    column = BoardColumn(board_id=board.id, name="To Do", order=1024.0)
    _db.session.add(column)
    _db.session.commit()
    return column


@pytest.fixture
def card(column, user):
    card = Card(column_id=column.id, title="Write specs", order=1024.0, created_by=user.id)
    _db.session.add(card)
    _db.session.commit()
    return card


@pytest.fixture
def comment(card, user):
    comment = Comment(card_id=card.id, user_id=user.id, content="First!")
    _db.session.add(comment)
    _db.session.commit()
    return comment
