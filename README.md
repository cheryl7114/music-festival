# Music Festival Manager

An ASP.NET Core REST API for organisers to manage festivals, performers, bookings, and expenses. The festival simulator projects ticket revenue, costs, profit or loss, and the number of tickets needed to break even.

[Open the live simulator](https://13.60.17.3/simulator/). The API and simulator run on AWS EC2 behind Nginx over HTTPS. Select **Click to start** and run the sample festival, or sign in to simulate one of your own festivals using its saved bookings and expenses. Planned expenses entered in the simulator apply only to the projection.

## Run locally

Install the .NET 10 SDK and run these commands from the repository root.

```sh
dotnet restore
dotnet run --project SOA_CA2/SOA_CA2.csproj --launch-profile http
```

The app applies EF Core migrations at startup and creates the local SQLite database if needed.

- Simulator at [localhost:5062/simulator/](http://localhost:5062/simulator/)
- Interactive API reference at [localhost:5062/scalar/v1](http://localhost:5062/scalar/v1) in the Development environment
- Deployed on AWS at https://13.60.17.3

### Local demo data

The submission ZIP includes the pre-populated SQLite database at `SOA_CA2/festivals.db`. Keep it in the project folder when extracting the ZIP and use the standard local run command above.
Sign in with `festival-demo@example.test` and password `Local festival demo 2027` to access the demo data.

Or, you can ignore this, register your own user, and explore the API yourself.

## API

| Resource | Base route | Operations |
| --- | --- | --- |
| Festivals | `/api/Festival` | Create, list, retrieve, update, delete |
| Performers | `/api/Performer` | Create, list, retrieve, update, delete |
| Performer bookings | `/api/PerformerBooking` | Create, list, retrieve, update, delete |
| Expenses | `/api/Expense` | Create, list, retrieve, update, delete |

Use `POST /api/Organiser/register` to create an organiser account and `POST /api/Organiser/login` to obtain an access token. Send it as `Authorization: Bearer <accessToken>` on protected requests.

Use `POST /api/Festival/{id}/simulate` with a ticket price and expected tickets sold to calculate projected revenue and profit using saved booking fees and expenses.

### Try the API

Open [SOA_CA2.http](SOA_CA2/SOA_CA2.http) in Rider's HTTP Client. Run the requests in order, starting with registration and login. The login request saves the access token for later requests. Replace the ID variables at the top with the IDs returned when you create each record. Run the simulation before the delete requests.

## Data model

Controllers use repository interfaces to access data. The repository implementations use EF Core with SQLite, and the API uses DTOs for requests and responses.

```mermaid
erDiagram
    Organisers ||--o{ Festivals : owns
    Organisers ||--o{ Performers : adds
    Festivals ||--o{ PerformerBookings : schedules
    Performers ||--o{ PerformerBookings : appears_in
    Festivals ||--o{ Expenses : records
```

## Tests

```sh
dotnet test
```

The automated tests cover profit, loss, break-even, festival ownership, and the rule that overlapping performer bookings are rejected while adjacent slots are allowed.

## References and asset credits

- [ASP.NET Core OpenAPI documentation](https://aka.ms/aspnet/openapi), also referenced in `Program.cs`.
- [Outdoor Music Festival background by Otomusu](https://www.otomusu.com/en/pixel-art/backgrounds-with-people/s26_music_fes/).
- [Kenney UI Pack — Pixel Adventure](https://kenney.nl/assets/ui-pack-pixel-adventure) for the pixel-art UI assets. See the [included CC0 license](SOA_CA2/wwwroot/simulator/assets/kenney/License.txt).
