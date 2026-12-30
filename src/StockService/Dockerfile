FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /repo
# Copy the project files first so Docker can reuse the restore layer when only code changes.
COPY src/Shared/Shared.csproj src/Shared/
COPY src/StockService/StockService.csproj src/StockService/
RUN dotnet restore src/StockService
COPY src/Shared src/Shared
COPY src/StockService src/StockService
RUN dotnet publish src/StockService -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
USER $APP_UID
ENTRYPOINT ["dotnet", "StockService.dll"]
