"""Seed script: populate categories, localities, and test officers."""
import asyncio
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.database import async_session, engine
from app.core.security import hash_password
from app.models.category import Category
from app.models.locality import Locality
from app.models.officer import Officer


CATEGORIES = [
    {"name": "Roads & Potholes", "name_hi": "सड़कें और गड्ढे", "responsible_role": "road_inspector"},
    {"name": "Water Supply", "name_hi": "जल आपूर्ति", "responsible_role": "water_supply_engineer"},
    {"name": "Drainage & Sewage", "name_hi": "नाली और सीवेज", "responsible_role": "sanitation_head"},
    {"name": "Electricity", "name_hi": "बिजली", "responsible_role": "electrical_engineer"},
    {"name": "Garbage & Waste", "name_hi": "कचरा और अपशिष्ट", "responsible_role": "sanitation_head"},
    {"name": "Street Lights", "name_hi": "स्ट्रीट लाइट", "responsible_role": "electrical_engineer"},
    {"name": "Public Toilets", "name_hi": "सार्वजनिक शौचालय", "responsible_role": "sanitation_head"},
    {"name": "Parks & Gardens", "name_hi": "पार्क और बगीचे", "responsible_role": "ward_officer"},
    {"name": "Encroachment", "name_hi": "अतिक्रमण", "responsible_role": "ward_officer"},
    {"name": "Building & Construction", "name_hi": "भवन और निर्माण", "responsible_role": "building_inspector"},
    {"name": "Noise Pollution", "name_hi": "ध्वनि प्रदूषण", "responsible_role": "ward_officer"},
    {"name": "Stray Animals", "name_hi": "आवारा पशु", "responsible_role": "ward_officer"},
    {"name": "Traffic & Parking", "name_hi": "यातायात और पार्किंग", "responsible_role": "traffic_officer"},
    {"name": "Other", "name_hi": "अन्य", "responsible_role": "ward_officer"},
]

LOCALITIES = [
    {
        "name": "Kolkata",
        "type": "city",
        "children": [
            {
                "name": "North Zone",
                "type": "zone",
                "children": [
                    {"name": "Ward 1 - Jorasanko", "type": "ward"},
                    {"name": "Ward 2 - Shyambazar", "type": "ward"},
                    {"name": "Ward 3 - Bagbazar", "type": "ward"},
                ],
            },
            {
                "name": "South Zone",
                "type": "zone",
                "children": [
                    {"name": "Ward 10 - Kalighat", "type": "ward"},
                    {"name": "Ward 11 - Bhowanipore", "type": "ward"},
                    {"name": "Ward 12 - Alipore", "type": "ward"},
                ],
            },
        ],
    },
]

TEST_OFFICERS = [
    {"email": "road.inspector@shikayat.dev", "name": "Rajesh Kumar", "role": "road_inspector", "designation": "Road Inspector"},
    {"email": "water.engineer@shikayat.dev", "name": "Priya Sharma", "role": "water_supply_engineer", "designation": "Water Supply Engineer"},
    {"email": "sanitation@shikayat.dev", "name": "Amit Patel", "role": "sanitation_head", "designation": "Sanitation Head"},
    {"email": "electrical@shikayat.dev", "name": "Sunita Devi", "role": "electrical_engineer", "designation": "Electrical Engineer"},
    {"email": "ward.officer@shikayat.dev", "name": "Vikram Singh", "role": "ward_officer", "designation": "Ward Officer"},
    {"email": "building@shikayat.dev", "name": "Neha Gupta", "role": "building_inspector", "designation": "Building Inspector"},
    {"email": "traffic@shikayat.dev", "name": "Arjun Reddy", "role": "traffic_officer", "designation": "Traffic Officer"},
]


async def seed_categories(session: AsyncSession):
    existing = await session.execute(select(Category))
    if existing.scalars().first():
        print("Categories already seeded, skipping.")
        return

    for cat_data in CATEGORIES:
        cat = Category(**cat_data)
        session.add(cat)
    await session.commit()
    print(f"Seeded {len(CATEGORIES)} categories.")


async def seed_localities(session: AsyncSession) -> dict[str, uuid.UUID]:
    """Returns a mapping of ward names to their IDs."""
    existing = await session.execute(select(Locality))
    if existing.scalars().first():
        print("Localities already seeded, skipping.")
        # Return existing ward IDs
        result = await session.execute(select(Locality).where(Locality.type == "ward"))
        wards = result.scalars().all()
        return {w.name: w.id for w in wards}

    ward_ids = {}

    for city_data in LOCALITIES:
        city = Locality(name=city_data["name"], type=city_data["type"])
        session.add(city)
        await session.flush()

        for zone_data in city_data.get("children", []):
            zone = Locality(name=zone_data["name"], type=zone_data["type"], parent_id=city.id)
            session.add(zone)
            await session.flush()

            for ward_data in zone_data.get("children", []):
                ward = Locality(name=ward_data["name"], type=ward_data["type"], parent_id=zone.id)
                session.add(ward)
                await session.flush()
                ward_ids[ward.name] = ward.id

    await session.commit()
    print(f"Seeded localities.")
    return ward_ids


async def seed_officers(session: AsyncSession, ward_ids: dict[str, uuid.UUID]):
    existing = await session.execute(select(Officer))
    if existing.scalars().first():
        print("Officers already seeded, skipping.")
        return

    ward_id_list = list(ward_ids.values())
    password_hash = hash_password("shikayat123")  # Default dev password

    for i, officer_data in enumerate(TEST_OFFICERS):
        jurisdiction_id = ward_id_list[i % len(ward_id_list)] if ward_id_list else None
        officer = Officer(
            email=officer_data["email"],
            password_hash=password_hash,
            name=officer_data["name"],
            role=officer_data["role"],
            designation=officer_data["designation"],
            jurisdiction_id=jurisdiction_id,
        )
        session.add(officer)

    await session.commit()
    print(f"Seeded {len(TEST_OFFICERS)} officers (password: shikayat123).")


async def main():
    async with async_session() as session:
        await seed_categories(session)
        ward_ids = await seed_localities(session)
        await seed_officers(session, ward_ids)
    await engine.dispose()
    print("Seeding complete!")


if __name__ == "__main__":
    asyncio.run(main())
