from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: str

class ProductDTO(BaseModel):
    product_id: str
    product_name: str
    category: str
    unit_cost: float
    selling_price: float
    supplier_id: str
    holding_cost_rate: Optional[float] = 0.20
    active: Optional[int] = 1

class WarehouseDTO(BaseModel):
    warehouse_id: str
    warehouse_name: str
    location: str
    echelon_level: str
    capacity: int
    lead_time: int

class TrainingConfig(BaseModel):
    n_estimators: Optional[int] = 300
    max_depth: Optional[int] = 6
    learning_rate: Optional[float] = 0.05
    subsample: Optional[float] = 0.8
    colsample_bytree: Optional[float] = 0.8
    test_size: Optional[float] = 0.15
    val_size: Optional[float] = 0.15

class ForecastRequest(BaseModel):
    product_id: Optional[str] = None
    warehouse_id: Optional[str] = None
    horizon_days: int = 30

class SimulationRequest(BaseModel):
    demand_growth_pct: float = 0.0  # e.g., +10% -> 10.0
    lead_time_change_days: int = 0
    service_level: float = 0.95
    promotion_impact_pct: float = 0.0
    safety_stock_factor: float = 1.0
    current_inventory_multiplier: float = 1.0
    supplier_capacity_pct: float = 100.0

class OrderActionRequest(BaseModel):
    order_id: int
    status: str  # 'Approved', 'Dispatched', 'Delivered', 'Cancelled'
