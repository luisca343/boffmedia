import { TeleportRequestDto } from '../../dto/teleport-request.dto';
import { TaxiStop } from '../../entities/taxi-stop.entity';
import { PlayerPosition } from '../../entities/player-position.entity';
import { TeleportOutcome } from '../../entities/teleport-outcome.entity';
import { NearbyOutcome } from '../../entities/nearby-player.entity';
import { GroupTeleportOutcome } from '../../entities/group-teleport-outcome.entity';

export interface IWingullTransportRepository {
  getTaxiStopsFromAPI(): Promise<TaxiStop[]>;
  getPlayerPositionFromAPI(uuid: string): Promise<PlayerPosition>;
  // Returns why it refused rather than throwing: the caller charges a fare on the answer.
  teleportPlayerInAPI(request: TeleportRequestDto): Promise<TeleportOutcome>;
  // Taxi group trips. A refusal is a value; an old jar without the routes is `not_available`.
  getNearbyPlayersFromAPI(uuid: string, radius: number): Promise<NearbyOutcome>;
  teleportGroupInAPI(
    stopId: string,
    driver: string,
    passengers: string[],
    radius: number,
  ): Promise<GroupTeleportOutcome>;
}
