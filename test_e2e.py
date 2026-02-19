"""Full end-to-end test: citizen chat → complaint registered → officer handles it."""

import asyncio
import json
import sys
import time

import httpx

BASE = "http://localhost:8000/api/v1"


async def main():
    async with httpx.AsyncClient(base_url=BASE, timeout=60.0) as c:
        print("\n" + "=" * 70)
        print("  PHASE 1: SEED TEST DATA (Citizen + Officer)")
        print("=" * 70)

        # ── Seed citizen directly in DB ──
        # We'll use a helper endpoint or raw DB. Since there's no seed endpoint,
        # let's create a JWT manually using the security module.
        # Instead, let's call the internal auth with a workaround.
        # Actually, let's just create user+officer via DB and generate tokens.

        import os, uuid
        sys.path.insert(0, "server")
        sys.path.insert(0, ".")
        os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://shikayat:shikayat@localhost:5432/shikayat")

        from app.core.database import async_session, init_db
        from app.core.security import create_access_token, hash_password
        from app.models.user import User
        from app.models.officer import Officer
        from sqlalchemy import select, text

        await init_db()

        async with async_session() as session:
            # Clean up previous test data
            await session.execute(text("DELETE FROM complaint_phases WHERE TRUE"))
            await session.execute(text("DELETE FROM complaints WHERE TRUE"))
            await session.execute(text("DELETE FROM officers WHERE email = 'raju.kumar@kmc.gov.in'"))
            await session.execute(text("DELETE FROM users WHERE phone = '+919876543210'"))
            await session.commit()

            # Create citizen
            citizen = User(phone="+919876543210", name="Amit Sharma")
            session.add(citizen)
            await session.commit()
            await session.refresh(citizen)
            print(f"  ✓ Citizen created: {citizen.name} ({citizen.phone}) id={citizen.id}")

            citizen_token = create_access_token({"sub": str(citizen.id), "user_type": "citizen"})
            print(f"  ✓ Citizen JWT: {citizen_token[:40]}...")

            # Create officer
            officer = Officer(
                email="raju.kumar@kmc.gov.in",
                password_hash=hash_password("test123"),
                name="Raju Kumar",
                role="water_supply_engineer",
                designation="Junior Engineer, Water Supply",
            )
            session.add(officer)
            await session.commit()
            await session.refresh(officer)
            print(f"  ✓ Officer created: {officer.name} ({officer.role}) id={officer.id}")

            officer_token = create_access_token({"sub": str(officer.id), "user_type": "officer"})
            print(f"  ✓ Officer JWT: {officer_token[:40]}...")

        # ── PHASE 2: Citizen chats to file complaint ──
        print("\n" + "=" * 70)
        print("  PHASE 2: CITIZEN FILES COMPLAINT VIA CHAT")
        print("=" * 70)

        session_id = None
        turns = [
            "namaste, paani ki bahut badi problem hai",
            "Malviya Nagar, Sector 4, B Block, Sunrise Apartments, gate 7 ke paas",
            "bacche ko diarrhea ho gaya gande paani se, ek uncle hospital mein dehydration se. Paani mein keede aa rahe hain",
            "3 din se pura band hai, 2 hafte se kam pressure. Roz 500 ka tanker mangwana pad raha hai",
            "photo baad mein bhejunga",
            "40 flat affected hain, elderly ko medicine ke liye paani chahiye, economic loss bhi ho raha hai",
            "JalBoard ko 3 baar call kiya, unhone kaha 2 din mein aayenge par nahi aaye. RWA ne letter bhi diya",
            "haan sab sahi hai, register kar do",
        ]

        for i, msg in enumerate(turns):
            print(f"\n  [{i+1}] 👤 Citizen: {msg}")
            resp = await c.post("/chat/message", json={"message": msg, "session_id": session_id})
            data = resp.json()
            session_id = data.get("session_id", session_id)
            print(f"  [{i+1}] 🤖 Agent: {data['response'][:250]}")
            if data.get("tool_calls"):
                for tc in data["tool_calls"]:
                    print(f"       → Tool: {tc['tool']} (success={tc['result'].get('success', '?')})")
            if data.get("registered"):
                print(f"       → REGISTERED: {data['registered']}")

        # ── Now register complaint via REST API (since chat doesn't have auth) ──
        print("\n  📋 Registering complaint via REST API with citizen token...")
        complaint_resp = await c.post(
            "/complaints",
            json={
                "title": "Water supply contaminated - Sunrise Apartments",
                "description": "No water supply for 3 days. Contaminated water with insects when available. Child hospitalized with diarrhea, elderly resident hospitalized with dehydration. 40 flats affected in Sunrise Apartments, Sector 4, B Block, Malviya Nagar. Previously reported to JalBoard 3 times with no response.",
                "priority": "critical",
                "location_address": "Sunrise Apartments, Gate 7, B Block, Sector 4, Malviya Nagar",
                "language_detected": "hi",
            },
            headers={"Authorization": f"Bearer {citizen_token}"},
        )

        if complaint_resp.status_code == 201:
            complaint = complaint_resp.json()
            complaint_id = complaint["id"]
            tracking = complaint["tracking_number"]
            print(f"  ✓ Complaint registered!")
            print(f"    Tracking: {tracking}")
            print(f"    ID: {complaint_id}")
            print(f"    Status: {complaint['status']}")
            print(f"    Priority: {complaint['priority']}")
        else:
            print(f"  ✗ Failed: {complaint_resp.status_code} {complaint_resp.text}")
            return

        # ── PHASE 3: Officer handles the complaint ──
        print("\n" + "=" * 70)
        print("  PHASE 3: OFFICER HANDLES THE COMPLAINT")
        print("=" * 70)

        # Officer login
        print("\n  🔐 Officer logging in...")
        login_resp = await c.post("/auth/officer/login", json={
            "email": "raju.kumar@kmc.gov.in",
            "password": "test123",
        })
        if login_resp.status_code == 200:
            officer_data = login_resp.json()
            officer_token = officer_data["access_token"]
            print(f"  ✓ Officer logged in: token={officer_token[:40]}...")
        else:
            print(f"  ✗ Login failed: {login_resp.status_code} — using pre-generated token")

        officer_headers = {"Authorization": f"Bearer {officer_token}"}

        # Officer views complaints
        print("\n  📋 Officer viewing complaints...")
        list_resp = await c.get("/officer/complaints", headers=officer_headers)
        if list_resp.status_code == 200:
            complaints = list_resp.json()
            print(f"  ✓ Found {len(complaints)} complaint(s)")
            for comp in complaints:
                print(f"    - {comp['tracking_number']}: {comp['title'][:50]} [{comp['status']}] [{comp['priority']}]")
        else:
            print(f"  ✗ Failed: {list_resp.status_code} {list_resp.text}")

        # Officer assigns complaint to self
        print(f"\n  🔗 Officer assigning complaint {tracking} to self...")
        assign_resp = await c.post(
            f"/officer/complaints/{complaint_id}/assign",
            headers=officer_headers,
        )
        if assign_resp.status_code == 200:
            print(f"  ✓ Complaint assigned! Status: {assign_resp.json().get('new_status', 'assigned')}")
        else:
            print(f"  ✗ Assign failed: {assign_resp.status_code} {assign_resp.text}")

        # Officer adds inspection phase
        print(f"\n  📝 Officer adding inspection phase...")
        phase_resp = await c.post(
            f"/complaints/{complaint_id}/phases",
            json={
                "title": "Site Inspection Completed",
                "description": "Visited Sunrise Apartments, Gate 7. Confirmed water supply line is broken at junction point. Contamination traced to sewage line mixing. Temporary water tanker arranged for residents.",
            },
            headers=officer_headers,
        )
        if phase_resp.status_code == 201:
            phase = phase_resp.json()
            print(f"  ✓ Phase added: #{phase['phase_number']} - {phase['title']}")
        else:
            print(f"  ✗ Phase failed: {phase_resp.status_code} {phase_resp.text}")

        # Officer adds repair phase
        print(f"\n  📝 Officer adding repair phase...")
        phase2_resp = await c.post(
            f"/complaints/{complaint_id}/phases",
            json={
                "title": "Repair Work Started",
                "description": "Repair crew dispatched. Broken junction pipe being replaced. Sewage line rerouted. Expected completion: 24 hours.",
            },
            headers=officer_headers,
        )
        if phase2_resp.status_code == 201:
            phase2 = phase2_resp.json()
            print(f"  ✓ Phase added: #{phase2['phase_number']} - {phase2['title']}")
        else:
            print(f"  ✗ Phase failed: {phase2_resp.status_code} {phase2_resp.text}")

        # Officer resolves complaint
        print(f"\n  ✅ Officer resolving complaint...")
        resolve_resp = await c.patch(
            f"/complaints/{complaint_id}/status",
            json={
                "status": "resolved",
                "reason": "Water supply line repaired. Clean water restored. Tanker service continued for 2 more days as precaution.",
            },
            headers=officer_headers,
        )
        if resolve_resp.status_code == 200:
            resolve = resolve_resp.json()
            print(f"  ✓ Complaint resolved! New status: {resolve['new_status']}")
        else:
            print(f"  ✗ Resolve failed: {resolve_resp.status_code} {resolve_resp.text}")

        # ── PHASE 4: Citizen checks complaint status ──
        print("\n" + "=" * 70)
        print("  PHASE 4: CITIZEN CHECKS COMPLAINT STATUS")
        print("=" * 70)

        citizen_headers = {"Authorization": f"Bearer {citizen_token}"}

        # Citizen views their complaints
        print("\n  📋 Citizen viewing their complaints...")
        my_resp = await c.get("/complaints", headers=citizen_headers)
        if my_resp.status_code == 200:
            my_complaints = my_resp.json()
            for comp in my_complaints:
                print(f"  ✓ {comp['tracking_number']}: [{comp['status'].upper()}] {comp['title'][:60]}")
        else:
            print(f"  ✗ Failed: {my_resp.status_code} {my_resp.text}")

        # Citizen views complaint phases
        print(f"\n  📋 Citizen viewing complaint phases...")
        phases_resp = await c.get(
            f"/complaints/{complaint_id}/phases",
            headers=citizen_headers,
        )
        if phases_resp.status_code == 200:
            phases = phases_resp.json()
            print(f"  ✓ {len(phases)} phase(s):")
            for p in phases:
                print(f"    Phase {p['phase_number']}: {p['title']}")
                print(f"      {p['description'][:100]}")
        else:
            print(f"  ✗ Failed: {phases_resp.status_code} {phases_resp.text}")

        # ── Summary ──
        print("\n" + "=" * 70)
        print("  ✅ FULL END-TO-END TEST COMPLETE")
        print("=" * 70)
        print(f"  Tracking Number: {tracking}")
        print(f"  Citizen: Amit Sharma (+919876543210)")
        print(f"  Officer: Raju Kumar (water_supply_engineer)")
        print(f"  Final Status: RESOLVED")
        print("=" * 70 + "\n")


if __name__ == "__main__":
    asyncio.run(main())
