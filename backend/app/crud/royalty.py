"""
CRUD operations for royalty calculations and country tariffs
"""
from typing import Optional, List
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.models.country_tariff import CountryTariff
from app.schemas.royalty import CountryTariffCreate, CountryTariffUpdate
import logging

logger = logging.getLogger(__name__)


async def create_country_tariff(
    session: AsyncSession,
    tariff_data: CountryTariffCreate
) -> CountryTariff:
    """Create a new country tariff"""
    tariff = CountryTariff(**tariff_data.model_dump())
    session.add(tariff)
    await session.commit()
    await session.refresh(tariff)
    logger.info(f"Created tariff for country: {tariff.country}")
    return tariff


async def get_country_tariff_by_country(
    session: AsyncSession,
    country: str
) -> Optional[CountryTariff]:
    """Get country tariff by country name"""
    statement = select(CountryTariff).where(CountryTariff.country == country)
    result = await session.exec(statement)
    return result.first()


async def get_all_country_tariffs(
    session: AsyncSession
) -> List[CountryTariff]:
    """Get all country tariffs"""
    statement = select(CountryTariff)
    result = await session.exec(statement)
    return result.all()


async def update_country_tariff(
    session: AsyncSession,
    country: str,
    tariff_update: CountryTariffUpdate
) -> Optional[CountryTariff]:
    """Update country tariff"""
    tariff = await get_country_tariff_by_country(session, country)
    if not tariff:
        return None
    
    update_data = tariff_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(tariff, key, value)
    
    session.add(tariff)
    await session.commit()
    await session.refresh(tariff)
    logger.info(f"Updated tariff for country: {country}")
    return tariff


async def delete_country_tariff(
    session: AsyncSession,
    country: str
) -> bool:
    """Delete country tariff"""
    tariff = await get_country_tariff_by_country(session, country)
    if not tariff:
        return False
    
    await session.delete(tariff)
    await session.commit()
    logger.info(f"Deleted tariff for country: {country}")
    return True


async def seed_default_tariffs(session: AsyncSession) -> None:
    """Seed database with default tariff data for common countries"""
    default_tariffs = [
        {
            "country": "United Kingdom",
            "pro": "PRS",
            "admin_rate": 0.23,
            "cultural_deduction": 0.0,
            "tariff_rate": 0.042,
            "maximum_charge": 1250.0
        },
        {
            "country": "United States",
            "pro": "ASCAP/BMI/SESAC",
            "admin_rate": 0.12,
            "cultural_deduction": 0.0,
            "tariff_rate": 0.03,
            "maximum_charge": None
        },
        {
            "country": "France",
            "pro": "SACEM",
            "admin_rate": 0.16,
            "cultural_deduction": 0.25,
            "tariff_rate": 0.04,
            "maximum_charge": None
        },
        {
            "country": "Germany",
            "pro": "GEMA",
            "admin_rate": 0.14,
            "cultural_deduction": 0.20,
            "tariff_rate": 0.038,
            "maximum_charge": None
        },
        {
            "country": "Australia",
            "pro": "APRA AMCOS",
            "admin_rate": 0.13,
            "cultural_deduction": 0.0,
            "tariff_rate": 0.032,
            "maximum_charge": None
        },
    ]
    
    for tariff_data in default_tariffs:
        existing = await get_country_tariff_by_country(session, tariff_data["country"])
        if not existing:
            tariff = CountryTariff(**tariff_data)
            session.add(tariff)
    
    await session.commit()
    logger.info("Seeded default country tariffs")

