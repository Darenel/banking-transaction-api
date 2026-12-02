package dev.darenel.banking;
import java.math.BigDecimal;
import java.util.UUID;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
@Testcontainers
@SpringBootTest
class BankingIntegrationTest {
 @Container static PostgreSQLContainer<?> pg=new PostgreSQLContainer<>("postgres:16");
 @DynamicPropertySource static void props(DynamicPropertyRegistry r){r.add("spring.datasource.url",pg::getJdbcUrl);r.add("spring.datasource.username",pg::getUsername);r.add("spring.datasource.password",pg::getPassword);}
 @Autowired TransferService service;@Autowired PostgresBanking db;
 @Test void duplicateConcurrentRetryBooksOnce() throws Exception {
  UUID from=UUID.fromString("10000000-0000-0000-0000-000000000001"), to=UUID.fromString("10000000-0000-0000-0000-000000000002");
  String key=UUID.randomUUID().toString();
  try(var executor=Executors.newVirtualThreadPerTaskExecutor()){
   Callable<BankingPort.Transfer> call=()->service.transfer(key,from,to,new BigDecimal("50.00"));
   var a=executor.submit(call);var b=executor.submit(call);
   assertEquals(a.get(20,TimeUnit.SECONDS).id(),b.get(20,TimeUnit.SECONDS).id());
  }
  assertThrows(Problem.class,()->service.transfer(key,from,to,new BigDecimal("51.00")));
  assertEquals(1,db.transfers(100,0).size());
  assertEquals(new BigDecimal("1450.00"),db.accounts(100,0).getFirst().balance());
  assertEquals(1,db.entries(from,100,0).size());
  assertThrows(Problem.class,()->service.transfer("insufficient",from,to,new BigDecimal("9999")));
  assertEquals(1,db.transfers(100,0).size());
 }
}
