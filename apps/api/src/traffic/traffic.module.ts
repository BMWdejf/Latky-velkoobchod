import {
  Global,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from "@nestjs/common";
import { RequestLogMiddleware } from "./request-log.middleware";
import { RequestLogService } from "./request-log.service";

@Global()
@Module({
  providers: [RequestLogService],
  exports: [RequestLogService],
})
export class TrafficModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLogMiddleware).forRoutes("*");
  }
}
