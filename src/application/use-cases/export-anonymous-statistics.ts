import {
  AnonymousStatisticsCollector,
  type AnonymousStatistics,
} from "../services/anonymous-statistics";
import type {
  AnonymousStatisticsOutputRepository,
  StoredAnonymousStatistics,
} from "../../repositories/anonymous-statistics-output-repository";

export interface ExportAnonymousStatisticsResult
  extends StoredAnonymousStatistics {
  readonly statistics: AnonymousStatistics;
}

export class ExportAnonymousStatisticsUseCase {
  constructor(
    private readonly collector: AnonymousStatisticsCollector,
    private readonly outputRepository: AnonymousStatisticsOutputRepository,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async execute(): Promise<ExportAnonymousStatisticsResult> {
    const statistics = await this.collector.collect();
    return this.outputRepository.create(statistics, this.now());
  }
}
