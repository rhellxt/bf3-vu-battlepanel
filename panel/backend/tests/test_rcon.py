"""Unit tests for Frostbite 2 RCON packet encoding, decoding, and parsers."""

from __future__ import annotations

import socket

from app.rcon import (
    FROM_SERVER_BIT,
    IS_RESPONSE_BIT,
    decode_packet,
    encode_packet,
    parse_map_list,
    parse_players,
    parse_server_info,
    read_response_packet,
)


def test_packet_roundtrip() -> None:
    s1, s2 = socket.socketpair()
    try:
        raw = encode_packet(["admin.say", "Hello BF3!", "all"], sequence=42)
        s1.sendall(raw)
        seq, words = decode_packet(s2)
        assert seq == 42
        assert words == ["admin.say", "Hello BF3!", "all"]
    finally:
        s1.close()
        s2.close()


def test_parse_server_info_live_shape() -> None:
    words = [
        "OK",
        "BF3 VU 60Hz Server",
        "4",
        "32",
        "ConquestLarge0",
        "MP_007",
        "0",
        "1",
        "2",
        "153",
        "2",
        "0",
        "AcceptingPlayers",
        "true",
        "false",
        "false",
        "3420",
        "1142",
    ]
    info = parse_server_info(words)
    assert info["server_name"] == "BF3 VU 60Hz Server"
    assert info["map_id"] == "MP_007"
    assert info["map_name"] == "Caspian Border"
    assert info["gamemode_label"] == "Conquest Large"
    assert info["us_tickets"] == 153
    assert info["ru_tickets"] == 2
    assert info["uptime_seconds"] == 3420
    assert info["round_time_seconds"] == 1142


def test_parse_players_strips_ip() -> None:
    words = [
        "OK",
        "12",
        "name",
        "guid",
        "teamId",
        "squadId",
        "kills",
        "deaths",
        "score",
        "rank",
        "ping",
        "spectator",
        "playerGuid",
        "ip",
        "1",
        "AlphaPlayer",
        "EA_ABC123",
        "1",
        "2",
        "12",
        "3",
        "3150",
        "45",
        "11",
        "false",
        "EA_ABC123",
        "203.0.113.10",
    ]
    players = parse_players(words)
    assert len(players) == 1
    p = players[0]
    assert p["name"] == "AlphaPlayer"
    assert p["team_id"] == 1
    assert p["squad_name"] == "Squad Bravo"
    assert p["kills"] == 12
    assert p["score"] == 3150
    assert "ip" not in p


def test_parse_map_list() -> None:
    words = [
        "OK",
        "2",
        "3",
        "MP_007",
        "ConquestLarge0",
        "1",
        "MP_Subway",
        "TeamDeathMatch0",
        "2",
    ]
    maps = parse_map_list(words)
    assert len(maps) == 2
    assert maps[0]["map_name"] == "Caspian Border"
    assert maps[1]["map_name"] == "Operation Metro"
    assert maps[1]["gamemode_label"] == "TDM"
    assert maps[1]["rounds"] == 2


def test_read_response_packet_skips_interleaved_server_events() -> None:
    s1, s2 = socket.socketpair()
    try:
        # Server sends an interleaved player.onKill event before answering seq=5
        s1.sendall(
            encode_packet(
                ["player.onKill", "BOT_Mason", "BOT_TriutLunacy", "Weapons/AK74M/AK74", "false"],
                sequence=99,
                is_response=False,
                from_server=True,
            )
        )
        # Stale response for an earlier sequence (seq=4) should also be skipped
        s1.sendall(encode_packet(["OK", "BF3", "21102"], sequence=4, is_response=True))
        # Actual response for seq=5
        s1.sendall(encode_packet(["OK", "expected-payload"], sequence=5, is_response=True))

        resp = read_response_packet(s2, expected_seq=5)
        assert resp == ["OK", "expected-payload"]

        # Verify the client acknowledged the server-initiated event with OK
        ack_seq, ack_words = decode_packet(s1)
        assert ack_words == ["OK"]
        assert ack_seq == (99 | FROM_SERVER_BIT | IS_RESPONSE_BIT)
    finally:
        s1.close()
        s2.close()
